import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ChatMessageDocument = ChatMessage & Document;

@Schema({ timestamps: true })
export class ChatMessage {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  senderId: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  receiverId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    trim: true,
    maxlength: 2000,
  })
  content: string;
}

export const ChatMessageSchema =
  SchemaFactory.createForClass(ChatMessage);

// Improve conversation history queries
ChatMessageSchema.index({
  senderId: 1,
  receiverId: 1,
  createdAt: -1,
});

ChatMessageSchema.index({
  receiverId: 1,
  senderId: 1,
  createdAt: -1,
});