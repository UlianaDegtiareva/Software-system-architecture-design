import { Inject, Injectable } from '@nestjs/common';
import type { Course } from '../domain/course';
import { CourseUnavailableError } from '../domain/errors';
import { COMPLETION_READER, COURSE_READER, type CompletionReader, type CourseReader } from '../persistence/ports';

@Injectable()
export class CourseService {
  constructor(
    @Inject(COURSE_READER) private readonly courses: CourseReader,
    @Inject(COMPLETION_READER) private readonly completions: CompletionReader,
  ) {}

  async getOpenCourses(courseIds: readonly string[]): Promise<Map<string, Course>> {
    const found = await this.courses.findByIds(courseIds);
    const byId = new Map(found.map((c) => [c.id, c]));

    const unavailable = courseIds.filter((id) => byId.get(id)?.status !== 'OPEN');
    if (unavailable.length > 0) throw new CourseUnavailableError(unavailable);

    return byId;
  }

  getCompletedCourses(listenerIds: readonly string[]): Promise<Map<string, Set<string>>> {
    return this.completions.findCompletedCourseIds(listenerIds);
  }
}
