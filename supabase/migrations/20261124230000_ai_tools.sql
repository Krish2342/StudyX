-- StudyX AI tools: typed tool metadata and private history management.

alter table public.ai_history
  add column if not exists title text;

alter table public.ai_history
  drop constraint if exists ai_history_tool_check;

alter table public.ai_history
  add constraint ai_history_tool_check check (
    tool in (
      'assignment',
      'exam_answer',
      'knowledge_answer',
      'explain',
      'translate',
      'pdf_translate',
      'quiz',
      'flashcards',
      'simple_explanation',
      'study_plan',
      'paper_prediction',
      'weak_topics',
      'summary',
      'question_generator'
    )
  );

update public.ai_history
set title = case tool
  when 'translate' then 'Translation'
  when 'explain' then 'Topic explanation'
  else initcap(replace(tool, '_', ' '))
end
where title is null;

alter table public.ai_history
  alter column title set default 'AI result';

drop policy if exists "users update own ai history" on public.ai_history;
create policy "users update own ai history"
on public.ai_history for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "users delete own ai history" on public.ai_history;
create policy "users delete own ai history"
on public.ai_history for delete to authenticated
using (user_id = auth.uid());
