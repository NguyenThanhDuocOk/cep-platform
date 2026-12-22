'use server';

import { refresh } from 'next/cache';
import { readUserContext } from '@/features/auth/session';
import { isTrack, uuid } from './model';

export async function uploadSpeakingAnswer(file: File) {
  if (!(file instanceof File) || file.size < 1 || file.size > 20 * 1024 * 1024
    || !['audio/webm', 'audio/webm;codecs=opus'].includes(file.type)) return null;
  const context = await readUserContext(true);
  if (!context?.permissions.includes('learning.study')) return null;
  const path = `${context.user.id}/submissions/${crypto.randomUUID()}.webm`;
  const { error } = await context.client.storage.from('learning').upload(path, file, {
    contentType: 'audio/webm', upsert: false,
  });
  return error ? null : path;
}

export async function recordActivity(track: string, lesson: string, attempt: number, form: FormData) {
  const action = form.get('action');
  if (!isTrack(track) || (lesson !== 'sample' && !uuid.test(lesson))
    || !Number.isSafeInteger(attempt) || attempt < 0
    || (action !== 'start' && action !== 'complete' && action !== 'submit')) return false;
  const response = String(form.get('answer') ?? '').trim();
  const audioPath = String(form.get('audioPath') ?? '').trim() || null;
  if (action === 'submit' && ((!response && !audioPath) || response.length > 5000)) return false;
  const context = await readUserContext(true);
  if (!context?.permissions.includes('learning.study')) return false;
  const result = audioPath
    ? await context.client.rpc('learning_record_audio', {
      course: track, lesson, action, expected_attempt: attempt,
      response: action === 'submit' ? response : null, recording: audioPath,
    })
    : await context.client.rpc('learning_record', {
      course: track, lesson, action, expected_attempt: attempt,
      response: action === 'submit' ? response : null,
    });
  let error = result.error;
  if (!error && audioPath && action === 'submit') {
    const reward = await context.client.rpc('learning_award_audio', {
      course: track, lesson, attempt_number: attempt + 1,
    });
    error = reward.error;
  }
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
