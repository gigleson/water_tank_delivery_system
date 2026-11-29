import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  Ack,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';

import { JwtService } from '@nestjs/jwt';
import { HttpException, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { Types } from 'mongoose';

import { ChatService } from './chat.service';

interface SocketUser {
  userId: string;
  email: string;
  role: string;
}

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
})
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
  ) {}

  // Authenticate socket connection
  async handleConnection(client: Socket) {
    try {
      const authToken = client.handshake.auth?.token;

      const authorization =
        client.handshake.headers.authorization;

      const token =
        typeof authToken === 'string'
          ? authToken
          : authorization?.startsWith('Bearer ')
            ? authorization.substring(7)
            : null;

      if (!token) {
        throw new Error('Authentication token missing');
      }

      const payload = await this.jwtService.verifyAsync(token);

      if (
        !payload.sub ||
        !Types.ObjectId.isValid(payload.sub)
      ) {
        throw new Error('Invalid authentication token');
      }

      const user: SocketUser = {
        userId: payload.sub,
        email: payload.email,
        role: payload.role,
      };

      client.data.user = user;

      // Each user joins their private room
      await client.join(`user:${user.userId}`);

      this.logger.log(`User connected: ${user.userId}`);
    } catch (error) {
      this.logger.warn('Socket authentication failed');
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const user = client.data.user as SocketUser | undefined;

    if (user) {
      this.logger.log(`User disconnected: ${user.userId}`);
    }
  }

  // Send a real-time message
  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      receiverId: string;
      content: string;
    },
    @Ack() ack?: (response: any) => void,
  ) {
    try {
      const user = client.data.user as SocketUser;

      if (!user) {
        throw new Error('Unauthorized');
      }

      if (
        !payload ||
        typeof payload.receiverId !== 'string' ||
        typeof payload.content !== 'string' ||
        !payload.content.trim() ||
        payload.content.trim().length > 2000
      ) {
        throw new Error('Invalid message content or receiver');
      }

      // Save message in MongoDB using existing service
      const result = await this.chatService.sendMessage(
        user.userId,
        payload.receiverId,
        { content: payload.content },
      );

      const savedMessage = result.data;

      // Notify sender's connected devices
      this.server
        .to(`user:${user.userId}`)
        .emit('newMessage', savedMessage);

      // Notify receiver's connected devices
      this.server
        .to(`user:${payload.receiverId}`)
        .emit('newMessage', savedMessage);

      ack?.({
        success: true,
        message: 'Message sent successfully',
        data: savedMessage,
      });
    } catch (error) {
      let message = 'Unable to send message';

      if (error instanceof HttpException) {
        const response = error.getResponse();
        message =
          typeof response === 'string'
            ? response
            : String(
                (response as any).message || error.message,
              );
      } else if (error instanceof Error) {
        message = error.message;
      }

      ack?.({
        success: false,
        message,
      });
    }
  }
}