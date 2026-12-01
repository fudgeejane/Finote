import { useParams } from "react-router-dom";
import MockExamsListPage from "../../components/utils/mock-exams/MockExamsListPage";
import MockExamDetail from "../../components/utils/mock-exams/MockExamDetail";

export default function MockExamsPage() {
    const { materialId } = useParams();
    return materialId ? <MockExamDetail /> : <MockExamsListPage />;
}
