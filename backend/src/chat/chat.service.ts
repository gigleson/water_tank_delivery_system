import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  ChatMessage,
  ChatMessageDocument,
} from './model/chat-message.model';

import { Users, UsersDocument } from '../users/model/users.model';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatMessage.name)
    private readonly chatModel: Model<ChatMessageDocument>,

    @InjectModel(Users.name)
    private readonly userModel: Model<UsersDocument>,
  ) {}

  // Send a message
  async sendMessage(
    senderId: string,
    receiverId: string,
    dto: SendMessageDto,
  ) {
    if (
      !Types.ObjectId.isValid(senderId) ||
      !Types.ObjectId.isValid(receiverId)
    ) {
      throw new BadRequestException('Invalid user ID');
    }

    if (senderId === receiverId) {
      throw new BadRequestException(
        'You cannot send a message to yourself',
      );
    }

    const receiver = await this.userModel.findById(receiverId);

    if (!receiver) {
      throw new NotFoundException('Receiver not found');
    }

    const message = await this.chatModel.create({
      senderId: new Types.ObjectId(senderId),
      receiverId: new Types.ObjectId(receiverId),
      content: dto.content,
    });

    return {
      success: true,
      message: 'Message sent successfully',
      data: message,
    };
  }

  // Retrieve conversation between two users
  async getConversation(
    userId: string,
    otherUserId: string,
    page = 1,
    limit = 20,
  ) {
    if (
      !Types.ObjectId.isValid(userId) ||
      !Types.ObjectId.isValid(otherUserId)
    ) {
      throw new BadRequestException('Invalid user ID');
    }

    if (userId === otherUserId) {
      throw new BadRequestException(
        'Invalid conversation',
      );
    }

    const receiver = await this.userModel.findById(otherUserId);

    if (!receiver) {
      throw new NotFoundException('User not found');
    }

    const skip = (page - 1) * limit;

    const filter = {
      $or: [
        {
          senderId: new Types.ObjectId(userId),
          receiverId: new Types.ObjectId(otherUserId),
        },
        {
          senderId: new Types.ObjectId(otherUserId),
          receiverId: new Types.ObjectId(userId),
        },
      ],
    };

    const [messages, total] = await Promise.all([
      this.chatModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      this.chatModel.countDocuments(filter),
    ]);

    return {
      success: true,
      data: messages.reverse(),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
  async getConversations(userId: string) {
  if (!Types.ObjectId.isValid(userId)) {
    throw new BadRequestException('Invalid user ID');
  }

  const currentUserId = new Types.ObjectId(userId);

  // Find the latest message exchanged with each user
  const conversations = await this.chatModel.aggregate([
    {
      $match: {
        $or: [
          { senderId: currentUserId },
          { receiverId: currentUserId },
        ],
      },
    },
    {
      $addFields: {
        otherUserId: {
          $cond: [
            { $eq: ['$senderId', currentUserId] },
            '$receiverId',
            '$senderId',
          ],
        },
      },
    },
    {
      $sort: { createdAt: -1 },
    },
    {
      $group: {
        _id: '$otherUserId',
        latestMessage: { $first: '$$ROOT' },
      },
    },
    {
      $sort: { 'latestMessage.createdAt': -1 },
    },
  ]);

  // Retrieve information about the other users
  const userIds = conversations.map(
    (conversation) => conversation._id,
  );

  const users = await this.userModel
    .find({ _id: { $in: userIds } })
    .select('name email role')
    .lean();

  const userMap = new Map(
    users.map((user) => [user._id.toString(), user]),
  );

  const data = conversations
    .map((conversation) => {
      const otherUser = userMap.get(
        conversation._id.toString(),
      );

      if (!otherUser) return null;

      return {
        user: otherUser,
        latestMessage: {
          _id: conversation.latestMessage._id,
          senderId: conversation.latestMessage.senderId,
          receiverId: conversation.latestMessage.receiverId,
          content: conversation.latestMessage.content,
          createdAt: conversation.latestMessage.createdAt,
        },
      };
    })
    .filter(Boolean);

  return {
    success: true,
    data,
  };
}
}