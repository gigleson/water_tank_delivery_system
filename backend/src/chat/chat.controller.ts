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

  // 1. Get all conversations
  @Get('conversations')
  @ApiOperation({
    summary: 'Get all conversations of the authenticated user',
  })
  async getConversations(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.chatService.getConversations(
      req.user.userId,
    );
  }

  // 2. Get conversation history
  @Get(':userId')
  @ApiOperation({
    summary: 'Get conversation with another user',
  })
  @ApiParam({
    name: 'userId',
    description: 'MongoDB ID of the other user',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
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

  // 3. Send a message
  @Post(':receiverId')
  @ApiOperation({
    summary: 'Send a message to another user',
  })
  @ApiParam({
    name: 'receiverId',
    description: 'MongoDB ID of the receiver',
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