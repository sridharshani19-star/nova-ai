import { Link } from "react-router-dom";
import { Card } from "./ui.tsx";
export const NoExam = ({ what = "this page" }: { what?: string }) => (
  <Card className="mx-auto mt-10 max-w-md text-center"><h1 className="text-xl font-bold">No active examination</h1><p className="mt-2 text-sm text-muted">Create an examination and add topics first, then come back to {what}.</p><Link className="btn btn-primary mt-4 inline-flex" to="/exams">Go to examinations</Link></Card>
);
