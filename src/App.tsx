import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppDataProvider } from "@/lib/data-layer";
import { DashboardScreen } from "@/screens/DashboardScreen";
import { AccountsScreen } from "@/screens/AccountsScreen";
import { AccountDetailScreen } from "@/screens/AccountDetailScreen";
import { StudioScreen } from "@/screens/StudioScreen";
import { FootageScreen } from "@/screens/FootageScreen";
import { ClipsScreen } from "@/screens/ClipsScreen";
import { QueueScreen } from "@/screens/QueueScreen";
import { TextsScreen } from "@/screens/TextsScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { AgentScreen } from "@/screens/AgentScreen";
import { DesignShowcaseScreen } from "@/screens/DesignShowcaseScreen";

export default function App() {
  return (
    <AppDataProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<DashboardScreen />} />
          <Route path="/accounts" element={<AccountsScreen />} />
          <Route path="/accounts/:id" element={<AccountDetailScreen />} />
          <Route path="/studio" element={<StudioScreen />} />
          <Route path="/footage" element={<FootageScreen />} />
          <Route path="/clips" element={<ClipsScreen />} />
          <Route path="/queue" element={<QueueScreen />} />
          <Route path="/texts" element={<TextsScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/agent" element={<AgentScreen />} />
          <Route path="/design" element={<DesignShowcaseScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppDataProvider>
  );
}
