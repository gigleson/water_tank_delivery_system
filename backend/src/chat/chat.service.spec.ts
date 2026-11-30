import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';

import { ChatService } from './chat.service';

describe('ChatService', () => {
  let service: ChatService;

  const senderId = new Types.ObjectId().toString();
  const receiverId = new Types.ObjectId().toString();

  const mockChatModel = {
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  };

  const mockUserModel = {
    findById: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    service = new ChatService(
      mockChatModel as any,
      mockUserModel as any,
    );
  });

  describe('sendMessage', () => {
    const dto = {
      content: 'Hello, when will my water delivery arrive?',
    };

    it('should send a message successfully', async () => {
      const savedMessage = {
        _id: new Types.ObjectId(),
        senderId,
        receiverId,
        content: dto.content,
      };

      mockUserModel.findById.mockResolvedValue({
        _id: receiverId,
      });

      mockChatModel.create.mockResolvedValue(savedMessage);

      const result = await service.sendMessage(
        senderId,
        receiverId,
        dto,
      );

      expect(mockUserModel.findById).toHaveBeenCalledWith(
        receiverId,
      );

      expect(mockChatModel.create).toHaveBeenCalled();

      expect(result.success).toBe(true);
      expect(result.message).toBe('Message sent successfully');
      expect(result.data).toEqual(savedMessage);
    });

    it('should reject an invalid sender ID', async () => {
      await expect(
        service.sendMessage('invalid-id', receiverId, dto),
      ).rejects.toThrow(BadRequestException);

      expect(mockChatModel.create).not.toHaveBeenCalled();
    });

    it('should reject an invalid receiver ID', async () => {
      await expect(
        service.sendMessage(senderId, 'invalid-id', dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject sending a message to yourself', async () => {
      await expect(
        service.sendMessage(senderId, senderId, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when receiver does not exist', async () => {
      mockUserModel.findById.mockResolvedValue(null);

      await expect(
        service.sendMessage(senderId, receiverId, dto),
      ).rejects.toThrow(NotFoundException);

      expect(mockChatModel.create).not.toHaveBeenCalled();
    });
  });

  describe('getConversation', () => {
    it('should return conversation messages successfully', async () => {
      const messages = [
        { content: 'Second message' },
        { content: 'First message' },
      ];

      const query = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue(messages),
      };

      mockUserModel.findById.mockResolvedValue({
        _id: receiverId,
      });

      mockChatModel.find.mockReturnValue(query);
      mockChatModel.countDocuments.mockResolvedValue(2);

      const result = await service.getConversation(
        senderId,
        receiverId,
        1,
        20,
      );

      expect(mockChatModel.find).toHaveBeenCalled();
      expect(query.sort).toHaveBeenCalledWith({
        createdAt: -1,
      });
      expect(query.skip).toHaveBeenCalledWith(0);
      expect(query.limit).toHaveBeenCalledWith(20);

      expect(result.success).toBe(true);
      expect(result.data).toEqual([
        { content: 'First message' },
        { content: 'Second message' },
      ]);

      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 2,
        totalPages: 1,
      });
    });

    it('should support pagination', async () => {
      const query = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      };

      mockUserModel.findById.mockResolvedValue({
        _id: receiverId,
      });

      mockChatModel.find.mockReturnValue(query);
      mockChatModel.countDocuments.mockResolvedValue(25);

      const result = await service.getConversation(
        senderId,
        receiverId,
        2,
        10,
      );

      expect(query.skip).toHaveBeenCalledWith(10);
      expect(query.limit).toHaveBeenCalledWith(10);
      expect(result.pagination.totalPages).toBe(3);
    });

    it('should reject invalid user IDs', async () => {
      await expect(
        service.getConversation(
          senderId,
          'invalid-id',
          1,
          20,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject a conversation with yourself', async () => {
      await expect(
        service.getConversation(
          senderId,
          senderId,
          1,
          20,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when the other user does not exist', async () => {
      mockUserModel.findById.mockResolvedValue(null);

      await expect(
        service.getConversation(
          senderId,
          receiverId,
          1,
          20,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getConversations', () => {
    it('should return conversations with latest messages', async () => {
      const otherUserObjectId = new Types.ObjectId(receiverId);

      const conversations = [
        {
          _id: otherUserObjectId,
          latestMessage: {
            _id: new Types.ObjectId(),
            senderId: new Types.ObjectId(senderId),
            receiverId: otherUserObjectId,
            content: 'Hello Admin',
            createdAt: new Date(),
          },
        },
      ];

      const users = [
        {
          _id: otherUserObjectId,
          name: 'Admin',
          email: 'admin@gmail.com',
          role: 'ADMIN',
        },
      ];

      const userQuery = {
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(users),
      };

      mockChatModel.aggregate.mockResolvedValue(conversations);
      mockUserModel.find.mockReturnValue(userQuery);

      const result = await service.getConversations(senderId);

      expect(mockChatModel.aggregate).toHaveBeenCalled();
      expect(mockUserModel.find).toHaveBeenCalled();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
   
    });

    it('should return an empty list when there are no conversations', async () => {
      const userQuery = {
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      };

      mockChatModel.aggregate.mockResolvedValue([]);
      mockUserModel.find.mockReturnValue(userQuery);

      const result = await service.getConversations(senderId);

      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
    });

    it('should reject an invalid user ID', async () => {
      await expect(
        service.getConversations('invalid-id'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});