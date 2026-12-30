// Each half builds its road before the start, so rolling one must not change the other.
import { createCourse } from '../skyline/course.js';
export { duration, laneWidth } from '../skyline/course.js';
export const { rollCourse, roadX, elevation, heading, incline } = createCourse();
