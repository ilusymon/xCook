package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"xcook/backend/internal/storage"
)

type UploadHandler struct {
	images *storage.ImageService
}

func NewUploadHandler(images *storage.ImageService) *UploadHandler {
	return &UploadHandler{images: images}
}

func (h *UploadHandler) UploadImage(c *gin.Context) {
	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "缺少图片文件"})
		return
	}

	file, err := fileHeader.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "读取上传文件失败"})
		return
	}

	result, err := h.images.UploadImage(c.Request.Context(), file, fileHeader)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":      true,
		"path":         result.Path,
		"url":          result.URL,
		"originalPath": result.OriginalPath,
		"originalUrl":  result.OriginalURL,
	})
}
