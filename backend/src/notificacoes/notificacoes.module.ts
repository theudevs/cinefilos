import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { FilmesConsumerService } from './filmes-consumer.service';
import {
  createFilmesKafka,
  FILMES_KAFKA,
  FILMES_KAFKA_GROUP_ID,
  filmesKafkaGroupId,
} from './filmes-kafka.config';
import { FilmesOutboxRelayService } from './filmes-outbox-relay.service';
import { NotificacoesController } from './notificacoes.controller';

@Module({
  imports: [PrismaModule],
  controllers: [NotificacoesController],
  providers: [
    { provide: FILMES_KAFKA, useFactory: createFilmesKafka },
    { provide: FILMES_KAFKA_GROUP_ID, useFactory: filmesKafkaGroupId },
    FilmesOutboxRelayService,
    FilmesConsumerService,
  ],
})
export class NotificacoesModule {}
