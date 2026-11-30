import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 20;
const MAX_OFFSET = (1n << 63n) - 1n;

@ApiTags('notificacoes')
@Controller('notificacoes')
export class NotificacoesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('filmes')
  @ApiBearerAuth('token')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Ler novidades de filmes projetadas do Kafka' })
  async filmes(
    @Query('antesDe') before?: string,
    @Query('depoisDe') after?: string,
  ) {
    if (before !== undefined && after !== undefined) {
      throw new BadRequestException('Informe apenas um cursor por consulta.');
    }
    const direction =
      after !== undefined
        ? 'after'
        : before !== undefined
          ? 'before'
          : 'latest';
    const cursor =
      direction === 'after' && after === ''
        ? null
        : direction === 'after'
          ? this.parseCursor(after)
          : direction === 'before'
            ? this.parseCursor(before)
            : null;
    const ascending = direction === 'after';
    const records = await this.prisma.filmeNotificacao.findMany({
      where:
        cursor === null
          ? undefined
          : { offset: ascending ? { gt: cursor } : { lt: cursor } },
      orderBy: { offset: ascending ? 'asc' : 'desc' },
      take: PAGE_SIZE + 1,
    });
    const hasMore = records.length > PAGE_SIZE;
    const page = records.slice(0, PAGE_SIZE);
    const itens = page.map((item) => ({
      eventId: item.eventId,
      filmeId: item.filmeId,
      titulo: item.titulo,
      ocorridoEm: item.ocorridoEm.toISOString(),
      cursor: this.encodeCursor(item.offset),
    }));
    const newest = ascending ? page.at(-1) : page[0];
    return {
      itens,
      ultimoCursor: newest ? this.encodeCursor(newest.offset) : (after ?? ''),
      maisAntigos: ascending ? false : hasMore,
      temMais: ascending ? hasMore : false,
    };
  }

  private encodeCursor(offset: bigint): string {
    return Buffer.from(offset.toString(), 'utf8').toString('base64url');
  }

  private parseCursor(value?: string): bigint {
    if (!value || !/^[A-Za-z0-9_-]+$/.test(value)) {
      throw new BadRequestException('Cursor inválido.');
    }
    const decoded = Buffer.from(value, 'base64url').toString('utf8');
    if (!/^(0|[1-9][0-9]*)$/.test(decoded)) {
      throw new BadRequestException('Cursor inválido.');
    }
    const offset = BigInt(decoded);
    if (offset > MAX_OFFSET || this.encodeCursor(offset) !== value) {
      throw new BadRequestException('Cursor inválido.');
    }
    return offset;
  }
}
