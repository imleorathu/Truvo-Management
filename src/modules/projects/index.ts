export { ProjectsView } from "./components/ProjectsView";
export { ProjectDetailsView } from "./components/ProjectDetailsView";
export { useProjectFilters } from "./hooks/useProjectFilters";
export {
  getProjectsPageData,
  getProjectDetailData,
} from "./services/project.service";
export type {
  ProjectRecord,
  ProjectOption,
  ProjectTemplateRecord,
  ProjectViewMode,
  ProjectsPageData,
  ProjectDetailData,
} from "./types/project.types";
