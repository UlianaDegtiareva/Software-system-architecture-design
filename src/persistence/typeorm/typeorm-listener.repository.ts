import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { Listener } from '../../domain/course';
import { CourseCompletionEntity, ListenerEntity } from '../entities';
import type { CompletionReader, ListenerReader } from '../ports';

@Injectable()
export class TypeOrmListenerRepository implements ListenerReader, CompletionReader {
  constructor(
    @InjectRepository(ListenerEntity) private readonly listeners: Repository<ListenerEntity>,
    @InjectRepository(CourseCompletionEntity) private readonly completions: Repository<CourseCompletionEntity>,
  ) {}

  findOwnedBy(ownerUserId: string, ids: readonly string[]): Promise<Listener[]> {
    return this.listeners.findBy({ ownerUserId, id: In([...ids]) });
  }

  async findCompletedCourseIds(listenerIds: readonly string[]): Promise<Map<string, Set<string>>> {
    const rows = await this.completions.findBy({ listenerId: In([...listenerIds]) });
    const result = new Map<string, Set<string>>();
    for (const { listenerId, courseId } of rows) {
      result.set(listenerId, (result.get(listenerId) ?? new Set()).add(courseId));
    }
    return result;
  }
}
