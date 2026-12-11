import AdminManagementPage from "../AdminManagementPage";
import AdminRoute from "../AdminRoute";

export default function AdminAccountsPage() {
  return <AdminRoute><AdminManagementPage section="admins" /></AdminRoute>;
}
