import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({
    meta: [
      { title: "Settings — InterviewCopilot admin" },
      { name: "description", content: "Protected settings business administration for InterviewCopilot." },
      { property: "og:title", content: "Settings — InterviewCopilot admin" },
      { property: "og:description", content: "Protected settings business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="settings" />,
});
