'use server';

import { refresh } from 'next/cache';
import { readUserContext } from '@/features/auth/session';
import { isTrack, uuid } from './model';

export async function recordActivity(track: string, lesson: string, attempt: number, form: FormData) {
  const action = form.get('action');
  if (!isTrack(track) || (lesson !== 'sample' && !uuid.test(lesson))
    || !Number.isSafeInteger(attempt) || attempt < 0
    || (action !== 'start' && action !== 'complete' && action !== 'submit')) return false;
  const response = String(form.get('answer') ?? '').trim();
  if (action === 'submit' && (!response || response.length > 5000)) return false;
  const context = await readUserContext(true);
  if (!context?.permissions.includes('learning.study')) return false;
  const { error } = await context.client.rpc('learning_record', {
    course: track, lesson, action, expected_attempt: attempt,
    response: action === 'submit' ? response : null,
  });
  if (!error) refresh();
  return !error;
}

export async function gradeActivity(id: string, form: FormData) {
  const points = String(form.get('points') ?? '');
  const comments = String(form.get('comments') ?? '').trim();
  if (!uuid.test(id) || !/^\d{1,3}$/.test(points) || Number(points) > 100
    || !comments || comments.length > 2000) return false;
  const context = await readUserContext(true);
  if (!context?.permissions.includes('learning.publish')) return false;
  const { error } = await context.client.rpc('learning_grade', { submission: id, points: Number(points), comments });
  if (!error) refresh();
  return !error;
}
