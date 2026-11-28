import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDarkMode } from "../../components/theme/DarkModeContext";
import useDialogFocus from "../../components/utils/study tools/useDialogFocus";
import { useAuth } from "../../auth/AuthContext";
import toast from "react-hot-toast";

const EMPTY_LOCATION_STATE = {};
const MIN_LOADING_DURATION_MS = 2000;

export function useStudyTools() {
    const { darkMode } = useDarkMode();
    const { user, apiRequest } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const requestedTab = location.state?.tab || new URLSearchParams(location.search).get("tab");
    const activeTab = requestedTab === "mock-exams" ? "mock-exams" : "flashcards";
    const locationState = location.state && typeof location.state === "object"
        ? location.state
        : EMPTY_LOCATION_STATE;
    const skeletonFill = darkMode ? "bg-white/10" : "bg-gray-200";
    const [notes, setNotes] = useState([]);
    const [notebooks, setNotebooks] = useState([]);
    const [notesLoading, setNotesLoading] = useState(true);
    const [notesError, setNotesError] = useState("");
    const [decks, setDecks] = useState([]);
    const [exams, setExams] = useState([]);
    const [modalOpen, setModalOpen] = useState(false);
    const [deleteItem, setDeleteItem] = useState(null);
    const [menuItemId, setMenuItemId] = useState(null);
    const [sortOrder, setSortOrder] = useState("recent");
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");
    const deleteDialogRef = useRef(null);
    const itemMenuRef = useRef(null);
    const materials = activeTab === "flashcards" ? decks : exams;
    const canCreate = !notesLoading && notes.length > 0;
    const sortedMaterials = [...materials].sort((first, second) => {
        if (sortOrder === "title") return first.title.localeCompare(second.title);
        if (sortOrder === "title-desc") return second.title.localeCompare(first.title);
        const firstCreated = Date.parse(first.createdAt) || 0;
        const secondCreated = Date.parse(second.createdAt) || 0;
        return sortOrder === "oldest"
            ? firstCreated - secondCreated
            : secondCreated - firstCreated;
    });

    useDialogFocus(deleteDialogRef, () => setDeleteItem(null), deleting);

    useEffect(() => {
        if (menuItemId === null) return undefined;
        const closeOnOutsideClick = (event) => {
            if (!itemMenuRef.current?.contains(event.target)) setMenuItemId(null);
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") setMenuItemId(null);
        };
        document.addEventListener("pointerdown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [menuItemId]);

    useEffect(() => {
        if (location.search) {
            navigate(location.pathname, {
                replace: true,
                state: { ...locationState, tab: activeTab },
            });
        }
    }, [activeTab, location.pathname, location.search, locationState, navigate]);

    useEffect(() => {
        let active = true;
        const loadNotes = async () => {
            const loadingStartedAt = Date.now();
            setNotesLoading(true);
            setNotesError("");
            try {
                const [notebookResponse, noteResponse, deckResponse, examResponse] = await Promise.all([
                    apiRequest("/notebooks"),
                    apiRequest("/notes"),
                    apiRequest("/study-materials?type=flashcards"),
                    apiRequest("/study-materials?type=mock-exams"),
                ]);
                if (active) {
                    setNotebooks(notebookResponse.notebooks);
                    setNotes(noteResponse.notes);
                    setDecks(deckResponse.materials);
                    setExams(examResponse.materials);
                }
            } catch (error) {
                if (active) setNotesError(error.message);
            } finally {
                const remainingLoadingTime = MIN_LOADING_DURATION_MS - (Date.now() - loadingStartedAt);
                if (active && remainingLoadingTime > 0) {
                    await new Promise((resolve) => window.setTimeout(resolve, remainingLoadingTime));
                }
                if (active) setNotesLoading(false);
            }
        };
        loadNotes();
        return () => { active = false; };
    }, [apiRequest, user?.id]);

    const generateMaterial = async (configuration, type) => {
        const { material } = await apiRequest("/study-materials/generate", {
            method: "POST",
            body: JSON.stringify({ ...configuration, type }),
        });
        if (type === "flashcards") setDecks((currentDecks) => [material, ...currentDecks]);
        else setExams((currentExams) => [material, ...currentExams]);
        setModalOpen(false);
        navigate(`/${type}/${encodeURIComponent(material.id)}`);
    };

    const deleteMaterial = async () => {
        if (!deleteItem || deleting) return;
        setDeleting(true);
        setDeleteError("");
        try {
            await apiRequest(`/study-materials/${encodeURIComponent(deleteItem.id)}`, { method: "DELETE" });
            if (deleteItem.type === "flashcards") {
                setDecks((currentDecks) => currentDecks.filter((deck) => deck.id !== deleteItem.id));
            } else {
                setExams((currentExams) => currentExams.filter((exam) => exam.id !== deleteItem.id));
            }
            setDeleteItem(null);
            toast.success("Study material deleted.");
        } catch (error) {
            setDeleteError(error.message);
        } finally {
            setDeleting(false);
        }
    };


    return { activeTab, canCreate, darkMode, decks, deleteDialogRef, deleteError, deleteItem, deleteMaterial, deleting, exams, generateMaterial, itemMenuRef, location, locationState, materials, menuItemId, modalOpen, navigate, notebooks, notes, notesError, notesLoading, setDeleteError, setDeleteItem, setMenuItemId, setModalOpen, setSortOrder, skeletonFill, sortOrder, sortedMaterials };
}
