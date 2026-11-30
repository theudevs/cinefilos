import { Kafka, logLevel } from 'kafkajs';

export const FILMES_KAFKA = Symbol('FILMES_KAFKA');
export const FILMES_KAFKA_GROUP_ID = Symbol('FILMES_KAFKA_GROUP_ID');

export function createFilmesKafka(): Kafka | null {
  const brokers = process.env.KAFKA_BROKERS?.split(',')
    .map((broker) => broker.trim())
    .filter(Boolean);

  if (!brokers?.length) return null;

  return new Kafka({
    brokers,
    clientId: 'cinefilos-filmes',
    connectionTimeout: 2_000,
    requestTimeout: 4_000,
    retry: { retries: 0 },
    logLevel: logLevel.NOTHING,
  });
}

export function filmesKafkaGroupId(): string {
  return (
    process.env.KAFKA_CONSUMER_GROUP_ID?.trim() || 'cinefilos-notificacoes-v1'
  );
}
