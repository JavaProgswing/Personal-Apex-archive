import React, { useState } from "react";
import Tasks from "./Tasks.jsx";
import Upcoming from "./Upcoming.jsx";
import { PageHeader, SegmentedTabs } from "../ui/ProductUI.jsx";

const VIEWS = [
  { key: "tasks", label: "Tasks", detail: "Decide and do" },
  { key: "schedule", label: "Schedule", detail: "Classes and deadlines" },
];

export default function Plan({ go, route }) {
  const [view, setView] = useState(
    route === "plan-schedule" ? "schedule" : "tasks",
  );

  return (
    <div className="product-page plan-workspace">
      <PageHeader
        eyebrow="Plan"
        title="Turn intentions into a realistic day."
        description="Keep the plan small, put important work on the calendar, and leave room for life."
      >
        <SegmentedTabs
          items={VIEWS}
          value={view}
          onChange={setView}
          label="Planning views"
        />
      </PageHeader>
      <div className="product-page-body plan-workspace-body">
        {view === "tasks" ? (
          <Tasks embedded />
        ) : (
          <Upcoming go={go} embedded />
        )}
      </div>
    </div>
  );
}
