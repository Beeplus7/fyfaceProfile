export const QUIZ = [
  {
    id: 'q1',
    q: 'What should be visible?',
    a: 'Hands, tools and work area',
    options: ['Mostly your face', 'Hands, tools and work area', 'A wide establishing shot of the street'],
  },
  {
    id: 'q2',
    q: 'When should recording begin?',
    a: 'At the required starting stage in the brief',
    options: ['After the interesting bit', 'At the required starting stage in the brief', 'Whenever the light looks good'],
  },
  {
    id: 'q3',
    q: 'If the camera captures confidential customer information?',
    a: 'Stop or correct, then report',
    options: ['Leave it — QA will blur', 'Stop or correct, then report', 'Post a warning in the caption'],
  },
  {
    id: 'q4',
    q: 'What happens to the original when you edit?',
    a: 'Preserve it per the retention policy',
    options: ['Overwrite it with the cut', 'Preserve it per the retention policy', 'Delete it to save space'],
  },
  {
    id: 'q5',
    q: 'What determines resolution and frame rate?',
    a: 'The task-specific capture spec',
    options: ['Whatever the phone defaults to', 'The task-specific capture spec', '4K always, even in the dark'],
  },
  {
    id: 'q6',
    q: 'If recording creates a safety risk?',
    a: 'Stop and address safety first',
    options: ['Finish the take then review', 'Stop and address safety first', 'Ask the buyer to waive it'],
  },
  {
    id: 'q7',
    q: 'If a large upload is interrupted?',
    a: 'Use resumable upload',
    options: ['Re-film the hour', 'Use resumable upload', 'Send a compressed story'],
  },
  {
    id: 'q8',
    q: 'Can you submit workplace footage without permission?',
    a: 'No — permissions must be established',
    options: ['Yes if faces are small', 'No — permissions must be established', 'Yes if you work there'],
  },
] as const;
