-- Question 1 on both intro tracks is a 3-minute background answer.

update public.interview_questions
set
  category_label = 'Your background',
  question_text = 'Introduce yourself and talk through your experience as a motel manager and what do you think is the most important trait as a motel manager.',
  prep_seconds = 15,
  max_answer_seconds = 180,
  active = true
where id in (
  'c1d0a001-0000-4000-8000-000000000001',
  'c1d0a002-0000-4000-8000-000000000001'
);
