import * as React from "react";
import {
  AgentConfirmationCard,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  KpiCard,
  QuotaMeter,
  RangeSlider,
  SegmentedControl,
  StatusBadge,
  StudioCanvasFrame,
  Switch,
  TextInput,
} from "@primitives";
import { AppShell } from "@/components/AppShell";

export function DesignShowcaseScreen() {
  const [mode, setMode] = React.useState("remix");
  const [bright, setBright] = React.useState(8);
  const [auto, setAuto] = React.useState(true);
  const [confirmState, setConfirmState] = React.useState<"pending" | "yes" | "no">("pending");

  return (
    <AppShell title="Design System Primitives (/design)" subtitle="คอมโพเนนต์มาตรฐานที่ใช้จริงใน ClipJung ผ่านเกณฑ์ WCAG AA 26/26">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-display text-base font-semibold">Buttons, Segmented Control & Badges</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button loading loadingLabel="กำลังเรนเดอร์...">เรนเดอร์</Button>
          </div>
          <SegmentedControl
            label="เลือกโหมดทดสอบ"
            value={mode}
            onChange={setMode}
            options={[
              { value: "raw", label: "raw" },
              { value: "remix", label: "remix" },
              { value: "merge", label: "merge" },
              { value: "talk", label: "talk" },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="neutral">plan</StatusBadge>
            <StatusBadge tone="accent" pulse>producing</StatusBadge>
            <StatusBadge tone="warning">review</StatusBadge>
            <StatusBadge tone="success">posted</StatusBadge>
            <StatusBadge tone="danger">dropped</StatusBadge>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-base font-semibold">Inputs, Sliders, Switch & Quota</h2>
          <TextInput label="ตัวอย่างช่องกรอกข้อมูล" defaultValue="รีวิวของใช้ในบ้าน TH" />
          <TextInput label="ตัวอย่างสถานะ Error" defaultValue="bad" error="กรุณากรอกข้อมูลให้ถูกต้อง" />
          <RangeSlider label="ความสว่างภาพ" value={bright} min={-40} max={40} onChange={setBright} />
          <Switch label="เปิดใช้งาน Autopilot" checked={auto} onChange={setAuto} />
          <QuotaMeter label="Claude 5h Window" percent={42} resetText="รีเซ็ตใน 2 ชม." />
        </Card>

        <Card className="space-y-4 flex flex-col items-center">
          <StudioCanvasFrame
            headline="จัดโต๊ะทำงานให้โล่งใน 10 วิ"
            priceOriginal="฿350"
            priceSale="฿189"
            fomoText="เช็กราคาล่าสุดที่ปุ่มตะกร้า"
            subtitlePreview="ซับไทย Kanit ExtraBold"
          />
        </Card>

        <Card className="space-y-4">
          <KpiCard label="ผู้ติดตามรวม" value="48,920" delta="+1,240 สัปดาห์นี้" tone="success" />
          <AgentConfirmationCard
            toolName="start_cut"
            summaryTh="สั่งตัดคลิปใหม่เข้าคิว"
            scopeDetail="sp-home-01 · 3 คลิป · post=queue"
            state={confirmState}
            onApprove={() => setConfirmState("yes")}
            onDeny={() => setConfirmState("no")}
          />
          <ErrorBanner title="ตัวอย่างแจ้งเตือนข้อผิดพลาด" detail="ไม่สามารถเชื่อมต่อปลายทาง" />
          <EmptyState title="ตัวอย่างสถานะว่าง" description="ยังไม่มีรายการในหมวดนี้" />
        </Card>
      </div>
    </AppShell>
  );
}
