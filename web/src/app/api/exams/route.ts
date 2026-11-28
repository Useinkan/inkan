import { listExams, publicExam } from "@/lib/exam/engine";
import { json } from "@/lib/guard";

export async function GET() {
  const exams = await listExams();
  return json({ exams: exams.map((e) => publicExam(e)) });
}
