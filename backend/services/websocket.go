package services

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// WSMessage WebSocket 消息格式
type WSMessage struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

// Client 代表一个 WebSocket 客户端连接
type Client struct {
	UserID string
	Conn   *websocket.Conn
	Send   chan []byte
	hub    *Hub
}

// Hub 管理所有 WebSocket 连接
type Hub struct {
	mu       sync.RWMutex
	clients  map[string]*Client // userID -> client

	upgrader websocket.Upgrader
}

// NewHub 创建新的 Hub
func NewHub() *Hub {
	return &Hub{
		clients: make(map[string]*Client),
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				return true // 允许所有来源（开发环境）
			},
		},
	}
}

// HandleConnection 处理 WebSocket 连接升级
func (h *Hub) HandleConnection(w http.ResponseWriter, r *http.Request, userID string) {
	conn, err := h.upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocket upgrade error: %v", err)
		return
	}

	client := &Client{
		UserID: userID,
		Conn:   conn,
		Send:   make(chan []byte, 64),
		hub:    h,
	}

	// 注册客户端
	h.mu.Lock()
	// 如果已有旧连接，关闭它
	if old, exists := h.clients[userID]; exists {
		close(old.Send)
		old.Conn.Close()
	}
	h.clients[userID] = client
	h.mu.Unlock()

	// 启动读写协程
	go client.writePump()
	go client.readPump()
}

// PushToUser 向指定用户推送消息
func (h *Hub) PushToUser(userID string, msg WSMessage) {
	h.mu.RLock()
	client, exists := h.clients[userID]
	h.mu.RUnlock()

	if !exists {
		return // 用户不在线，不推送
	}

	data, err := json.Marshal(msg)
	if err != nil {
		log.Printf("WS marshal error: %v", err)
		return
	}

	select {
	case client.Send <- data:
	default:
		// 发送缓冲区已满，关闭连接
		h.unregister(client)
	}
}

// PushToUsers 向多个用户推送消息
func (h *Hub) PushToUsers(userIDs []string, msg WSMessage) {
	for _, uid := range userIDs {
		h.PushToUser(uid, msg)
	}
}

// unregister 注销客户端
func (h *Hub) unregister(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if c, exists := h.clients[client.UserID]; exists && c == client {
		delete(h.clients, client.UserID)
		close(client.Send)
		client.Conn.Close()
	}
}

// writePump 向客户端写消息
func (c *Client) writePump() {
	ticker := time.NewTicker(30 * time.Second)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case msg, ok := <-c.Send:
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.Conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			// 心跳 ping
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// readPump 从客户端读消息（处理 pong 和关闭）
func (c *Client) readPump() {
	defer func() {
		c.hub.unregister(c)
	}()

	c.Conn.SetReadLimit(512)
	c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	for {
		_, _, err := c.Conn.ReadMessage()
		if err != nil {
			break
		}
	}
}
