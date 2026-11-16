package service

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"regexp"
	"time"

	"github.com/go-sql-driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const pairingInviteLifetime = 24 * time.Hour

var pairingCodePattern = regexp.MustCompile(`^[0-9]{6}$`)

type PairingPartner struct {
	NickName string `json:"nickName"`
}

type PairingInvite struct {
	Code      string    `json:"code"`
	ExpiresAt time.Time `json:"expiresAt"`
}

type PairingStatus struct {
	Partner *PairingPartner `json:"partner,omitempty"`
	Invite  *PairingInvite  `json:"invite,omitempty"`
}

type pairingUser struct {
	ID               uint64
	NickName         string
	PartnerID        *uint64
	PairingCode      *string
	PairingExpiresAt *time.Time
}

func (pairingUser) TableName() string { return "users" }

func (u pairingUser) invite(now time.Time) *PairingInvite {
	if u.PairingCode == nil || u.PairingExpiresAt == nil || !u.PairingExpiresAt.After(now) {
		return nil
	}
	return &PairingInvite{Code: *u.PairingCode, ExpiresAt: *u.PairingExpiresAt}
}

func (s *FunctionService) GetPairing(ctx context.Context, openID string) (*PairingStatus, error) {
	db := s.db.WithContext(ctx)
	var user pairingUser
	if err := db.Where("open_id = ?", openID).Take(&user).Error; err != nil {
		return nil, err
	}
	if user.PartnerID == nil {
		return &PairingStatus{Invite: user.invite(time.Now())}, nil
	}

	var partner pairingUser
	if err := db.Take(&partner, *user.PartnerID).Error; err != nil {
		return nil, err
	}
	return &PairingStatus{Partner: &PairingPartner{NickName: partner.NickName}}, nil
}

func (s *FunctionService) CreatePairingInvite(ctx context.Context, openID string) (*PairingInvite, error) {
	var invite *PairingInvite
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var user pairingUser
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("open_id = ?", openID).Take(&user).Error; err != nil {
			return err
		}
		if user.PartnerID != nil {
			return &ServiceError{Status: http.StatusConflict, Message: "你已完成配对"}
		}
		now := time.Now()
		if invite = user.invite(now); invite != nil {
			return nil
		}

		for range 10 {
			number, err := rand.Int(rand.Reader, big.NewInt(1000000))
			if err != nil {
				return err
			}
			code := fmt.Sprintf("%06d", number.Int64())
			if user.PairingCode != nil && code == *user.PairingCode {
				continue
			}
			expiresAt := now.Add(pairingInviteLifetime).Truncate(time.Millisecond)
			err = tx.Model(&pairingUser{}).Where("id = ?", user.ID).Updates(map[string]any{
				"pairing_code": code, "pairing_expires_at": expiresAt,
			}).Error
			if err == nil {
				invite = &PairingInvite{Code: code, ExpiresAt: expiresAt}
				return nil
			}
			var duplicate *mysql.MySQLError
			if !errors.As(err, &duplicate) || duplicate.Number != 1062 {
				return err
			}
		}
		return &ServiceError{Status: http.StatusServiceUnavailable, Message: "暂时无法生成邀请码，请重试"}
	})
	if err != nil {
		return nil, err
	}
	return invite, nil
}

func (s *FunctionService) JoinPairing(ctx context.Context, openID, code string) (*PairingStatus, error) {
	if !pairingCodePattern.MatchString(code) {
		return nil, badRequest("请输入 6 位数字邀请码")
	}

	db := s.db.WithContext(ctx)
	user, err := s.mustGetUserByOpenID(ctx, openID)
	if err != nil {
		return nil, err
	}

	// Count attempts independently so invalid codes also consume the limit.
	result := db.Exec(`UPDATE users
		SET pairing_attempts = IF(pairing_retry_at > CURRENT_TIMESTAMP(3), pairing_attempts + 1, 1),
		    pairing_retry_at = IF(pairing_retry_at > CURRENT_TIMESTAMP(3), pairing_retry_at, CURRENT_TIMESTAMP(3) + INTERVAL 15 MINUTE)
		WHERE id = ? AND (pairing_retry_at IS NULL OR pairing_retry_at <= CURRENT_TIMESTAMP(3) OR pairing_attempts < 10)`, user.ID)
	if result.Error != nil {
		return nil, result.Error
	}
	if result.RowsAffected == 0 {
		return nil, &ServiceError{Status: http.StatusTooManyRequests, Message: "尝试次数过多，请稍后再试"}
	}

	var inviter pairingUser
	invalidInvite := notFound("邀请码无效或已过期，请向对方确认")
	if err := db.Select("id").Where("pairing_code = ?", code).Take(&inviter).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, invalidInvite
		}
		return nil, err
	}
	if user.ID == inviter.ID {
		return nil, badRequest("不能使用自己的邀请码")
	}

	var partner PairingPartner
	err = db.Transaction(func(tx *gorm.DB) error {
		// Both accounts are locked in primary key order, including cross-invitations.
		var first, second pairingUser
		lock := clause.Locking{Strength: "UPDATE"}
		if err := tx.Clauses(lock).Take(&first, min(user.ID, inviter.ID)).Error; err != nil {
			return err
		}
		if err := tx.Clauses(lock).Take(&second, max(user.ID, inviter.ID)).Error; err != nil {
			return err
		}
		member, owner := first, second
		if member.ID != user.ID {
			member, owner = second, first
		}
		if member.PartnerID != nil {
			return &ServiceError{Status: http.StatusConflict, Message: "你已完成配对"}
		}
		invite := owner.invite(time.Now())
		if owner.PartnerID != nil || invite == nil || invite.Code != code {
			return invalidInvite
		}
		for _, pair := range [][2]uint64{{first.ID, second.ID}, {second.ID, first.ID}} {
			if err := tx.Model(&pairingUser{}).Where("id = ?", pair[0]).Updates(map[string]any{
				"partner_id": pair[1], "pairing_code": nil, "pairing_expires_at": nil,
			}).Error; err != nil {
				return err
			}
		}
		partner.NickName = owner.NickName
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &PairingStatus{Partner: &partner}, nil
}
