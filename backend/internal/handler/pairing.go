package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"xcook/backend/internal/middleware"
)

func (h *RestHandler) GetPairing(c *gin.Context) {
	result, err := h.functionService.GetPairing(c.Request.Context(), middleware.OpenIDFromContext(c))
	h.respond(c, result, err)
}

func (h *RestHandler) CreatePairingInvite(c *gin.Context) {
	result, err := h.functionService.CreatePairingInvite(c.Request.Context(), middleware.OpenIDFromContext(c))
	h.respond(c, result, err)
}

func (h *RestHandler) JoinPairing(c *gin.Context) {
	var request struct {
		Code string `json:"code"`
	}
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "请求体格式错误"})
		return
	}
	result, err := h.functionService.JoinPairing(c.Request.Context(), middleware.OpenIDFromContext(c), request.Code)
	h.respond(c, result, err)
}
