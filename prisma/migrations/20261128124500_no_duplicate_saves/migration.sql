-- The same idea, plan or to-do can't be saved twice from one thread, however
-- many times a confirmation is clicked or spoken. Existing duplicates were
-- removed before this was applied.
CREATE UNIQUE INDEX "ideas_user_id_thread_id_title_key" ON "ideas"("user_id", "thread_id", "title");
CREATE UNIQUE INDEX "plans_user_id_thread_id_goal_key" ON "plans"("user_id", "thread_id", "goal");
CREATE UNIQUE INDEX "todos_user_id_thread_id_text_key" ON "todos"("user_id", "thread_id", "text");
