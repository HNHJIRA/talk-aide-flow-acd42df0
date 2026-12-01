import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Overview — InterviewCopilot admin" },
      { name: "description", content: "Protected overview business administration for InterviewCopilot." },
      { property: "og:title", content: "Overview — InterviewCopilot admin" },
      { property: "og:description", content: "Protected overview business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="overview" />,
});
