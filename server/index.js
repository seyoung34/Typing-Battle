import express from 'express'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Server } from 'socket.io'
import { createRoomManager } from './roomState.js'

const PORT = Number(process.env.PORT ?? 3001)

const app = express()
const server = createServer(app)
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN ?? '*',
  },
})
const rooms = createRoomManager(io)

const __dirname = dirname(fileURLToPath(import.meta.url))
const distPath = join(__dirname, '..', 'dist')

app.use(express.static(distPath))
app.use((_request, response) => {
  response.sendFile(join(distPath, 'index.html'))
})

io.on('connection', (socket) => {
  socket.emit('room:listUpdated', rooms.roomList())

  socket.on('room:list', () => {
    socket.emit('room:listUpdated', rooms.roomList())
  })

  socket.on('room:create', (payload) => {
    rooms.createRoom(socket, payload)
  })

  socket.on('room:join', (payload) => {
    rooms.joinRoomById(socket, payload)
  })

  socket.on('game:ready', () => {
    rooms.readyPlayer(socket.id)
  })

  socket.on('game:unready', () => {
    rooms.unreadyPlayer(socket.id)
  })

  socket.on('game:start', () => {
    rooms.startGame(socket)
  })

  socket.on('game:submitText', (payload) => {
    rooms.submitText(socket, payload)
  })

  socket.on('game:surrender', () => {
    rooms.surrender(socket.id)
  })

  socket.on('room:leave', () => {
    rooms.removePlayer(socket.id)
  })

  socket.on('disconnect', () => {
    rooms.removePlayer(socket.id)
  })
})

server.listen(PORT, () => {
  console.log(`Typing Battle server listening on http://localhost:${PORT}`)
})
