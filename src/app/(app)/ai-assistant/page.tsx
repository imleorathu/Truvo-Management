import { PageHeading } from "@/components/page-heading";
import { AiChat } from "@/components/ai-chat";
export default function AiAssistantPage(){return <div><PageHeading title="AI Assistant" description="An optional assistant for operational questions, planning and writing support."/><AiChat/><p className="mt-3 text-xs text-neutral-400">For privacy, this starter does not automatically send your workspace records to the AI provider. Add a deliberate, permission-aware retrieval layer before enabling data-grounded answers.</p></div>}
