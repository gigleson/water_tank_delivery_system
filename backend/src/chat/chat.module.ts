import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';

import {
  ChatMessage,
  ChatMessageSchema,
} from './model/chat-message.model';

import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: ChatMessage.name,
        schema: ChatMessageSchema,
      },
    ]),

    UsersModule,

    JwtModule.register({
      secret: process.env.JWT_SECRET,
    }),
  ],

  controllers: [ChatController],

  providers: [
    ChatService,
    ChatGateway,
  ],

  exports: [ChatService],
})
export class ChatModule {}