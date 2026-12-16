import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { Course } from '../../domain/course';
import { CourseEntity } from '../entities';
import type { CourseReader } from '../ports';

@Injectable()
export class TypeOrmCourseRepository implements CourseReader {
  constructor(@InjectRepository(CourseEntity) private readonly repo: Repository<CourseEntity>) {}

  async findByIds(ids: readonly string[]): Promise<Course[]> {
    const rows = await this.repo.findBy({ id: In([...ids]) });
    return rows.map(({ prerequisites: _omit, ...course }) => course);
  }
}
