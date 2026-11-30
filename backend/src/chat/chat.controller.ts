import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { AuthGuard } from '@nestjs/passport';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';

import { Request } from 'express';

import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';


interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: string;
  };
}

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  // Get all conversations
  @Get('conversations')
  @ApiOperation({
    summary: 'Get all conversations',
    description:
      'Retrieves all conversations belonging to the authenticated user, including the latest message and other user details.',
  })
  @ApiOkResponse({
    description: 'Conversations retrieved successfully',
    schema: {
      example: {
        success: true,
        data: [
          {
            user: {
              _id: '6b0811e89538b652cf4d05d1',
              name: 'Admin',
              email: 'admin@gmail.com',
              role: 'ADMIN',
            },
            latestMessage: {
              _id: '6b0811e89538b652cf4d05d2',
              senderId: '6b0811e89538b652cf4d05d1',
              receiverId: '6b0412221210044dd69754a7',
              content: 'Hello, I need help with my order.',
              createdAt: '2026-11-30T03:00:00.000Z',
            },
          },
        ],
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - JWT token is missing or invalid',
  })
  async getConversations(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.chatService.getConversations(
      req.user.userId,
    );
  }

  // Get conversation history
  @Get(':userId')
  @ApiOperation({
    summary: 'Get conversation history',
    description:
      'Retrieves paginated messages exchanged between the authenticated user and another user.',
  })
  @ApiParam({
    name: 'userId',
    description: 'MongoDB ID of the other user',
    example: '6b0811e89538b652cf4d05d1',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of messages per page',
    example: 20,
  })
  @ApiOkResponse({
    description: 'Conversation retrieved successfully',
    schema: {
      example: {
        success: true,
        data: [
          {
            _id: '6b0811e89538b652cf4d05d2',
            senderId: '6b0412221210044dd69754a7',
            receiverId: '6b0811e89538b652cf4d05d1',
            content: 'Hello Admin',
          },
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid user ID',
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized',
  })
  @ApiNotFoundResponse({
    description: 'User not found',
  })
  async getConversation(
    @Req() req: AuthenticatedRequest,
    @Param('userId') userId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.chatService.getConversation(
      req.user.userId,
      userId,
      page,
      limit,
    );
  }

  // Send a message
  @Post(':receiverId')
  @ApiOperation({
    summary: 'Send a message',
    description:
      'Sends a message to another registered user. The sender ID is obtained from the authenticated JWT token.',
  })
  @ApiParam({
    name: 'receiverId',
    description: 'MongoDB ID of the message receiver',
    example: '6b0811e89538b652cf4d05d1',
  })
  @ApiBody({
    type: SendMessageDto,
    description: 'Message content',
  })
  @ApiCreatedResponse({
    description: 'Message sent successfully',
    schema: {
      example: {
        success: true,
        message: 'Message sent successfully',
        data: {
          _id: '6b0811e89538b652cf4d05d2',
          senderId: '6b0412221210044dd69754a7',
          receiverId: '6b0811e89538b652cf4d05d1',
          content: 'Hello Admin',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid user ID or message validation error',
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized',
  })
  @ApiNotFoundResponse({
    description: 'Receiver not found',
  })
  async sendMessage(
    @Req() req: AuthenticatedRequest,
    @Param('receiverId') receiverId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(
      req.user.userId,
      receiverId,
      dto,
    );
  }
}