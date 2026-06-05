import { useState, useEffect } from "react";
import { Plus, Search, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { adminUserService } from "@/services/adminUserService";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminTable } from "@/components/admin/AdminTable";
import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useAuthStore } from "@/stores/useAuthStore";

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const roleVariant = { admin: "destructive", nhanvien: "warning", customer: "secondary" };
const roleLabel = { admin: "Admin", nhanvien: "Nhân viên", customer: "Khách hàng" };

const createSchema = z.object({
  username: z.string().min(3, "Tối thiểu 3 ký tự"),
  password: z.string().min(6, "Tối thiểu 6 ký tự"),
  email: z.string().email("Email không hợp lệ"),
  firstName: z.string().min(1, "Bắt buộc"),
  lastName: z.string().min(1, "Bắt buộc"),
  role: z.enum(["customer", "nhanvien", "admin"]),
  phone: z.string().optional(),
});

const resetSchema = z.object({
  newPassword: z.string().min(6, "Tối thiểu 6 ký tự"),
});

function CreateUserForm({ onSubmit, loading }) {
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(createSchema),
    defaultValues: { role: "customer" },
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Họ *</Label>
          <Input placeholder="Nguyễn" {...register("firstName")} />
          {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Tên *</Label>
          <Input placeholder="Văn A" {...register("lastName")} />
          {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Username *</Label>
        <Input placeholder="nguyenvana" {...register("username")} />
        {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label>Email *</Label>
        <Input type="email" placeholder="email@example.com" {...register("email")} />
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label>Mật khẩu *</Label>
        <Input type="password" placeholder="Tối thiểu 6 ký tự" {...register("password")} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Role</Label>
          <Select value={watch("role")} onValueChange={v => setValue("role", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="customer">Khách hàng</SelectItem>
              <SelectItem value="nhanvien">Nhân viên</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Số điện thoại</Label>
          <Input placeholder="0901..." {...register("phone")} />
        </div>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Đang tạo..." : "Tạo tài khoản"}
      </Button>
    </form>
  );
}

export default function UsersPage() {
  const { data, total, totalPages, loading, params, updateParams, setPage, refetch } = useAdminData(
    adminUserService.getAll
  );
  const { user: currentUser } = useAuthStore();
  const isAdmin = currentUser?.role === "admin";
  const [dialog, setDialog] = useState(null); // null | "create" | { mode:"reset", user }
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    if (debouncedSearch !== undefined) {
      updateParams({ search: debouncedSearch });
    }
  }, [debouncedSearch]);

  // Inline role update
  const handleRoleChange = async (userId, role) => {
    try {
      await adminUserService.update(userId, { role });
      toast.success("Đã đổi role!");
      refetch();
    } catch (err) {
      toast.error("Lỗi đổi role");
    }
  };

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await adminUserService.create(data);
      toast.success("Tạo tài khoản thành công!");
      setDialog(null);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lỗi tạo tài khoản");
    } finally { setSaving(false); }
  };

  const handleResetPassword = async ({ newPassword }) => {
    setSaving(true);
    try {
      await adminUserService.resetPassword(dialog.user._id, { newPassword });
      toast.success("Reset mật khẩu thành công!");
      setDialog(null);
    } catch (err) {
      toast.error("Lỗi reset mật khẩu");
    } finally { setSaving(false); }
  };

  const { register: rReg, handleSubmit: rSubmit, formState: { errors: rErr } } = useForm({ resolver: zodResolver(resetSchema) });

  return (
    <>
      <AdminTable
        title="Người dùng"
        actions={
          <>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                placeholder="Tìm user..."
                className="pl-8 h-8 w-58"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Button size="sm" onClick={() => setDialog("create")} disabled={!isAdmin} title={!isAdmin ? "Chỉ quản trị viên mới có thể tạo tài khoản" : undefined}>
              <Plus className="size-4" /> Tạo tài khoản
            </Button>
          </>
        }
        columns={[
          { key: "user", label: "Người dùng" },
          { key: "email", label: "Email" },
          { key: "role", label: "Role" },
          { key: "created", label: "Ngày tạo" },
          { key: "actions", label: "", className: "w-28" },
        ]}
        data={data}
        total={total}
        totalPages={totalPages}
        page={params.page}
        onPageChange={setPage}
        loading={loading}
        emptyMessage="Không có người dùng nào"
        renderRow={(user) => (
          <TableRow key={user._id}>
            <TableCell>
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                  {user.displayName?.[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium">{user.displayName}</p>
                  <p className="text-xs text-muted-foreground">@{user.username}</p>
                </div>
              </div>
            </TableCell>
            <TableCell className="text-sm">{user.email}</TableCell>
            <TableCell>
              <Select value={user.role} onValueChange={v => handleRoleChange(user._id, v)} disabled={!isAdmin}>
                <SelectTrigger className={`h-7 w-32 text-xs ${!isAdmin ? "opacity-60 cursor-not-allowed" : ""}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">Khách hàng</SelectItem>
                  <SelectItem value="nhanvien">Nhân viên</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {new Date(user.createdAt).toLocaleDateString("vi-VN")}
            </TableCell>
            <TableCell>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={() => setDialog({ mode: "reset", user })}
                disabled={!isAdmin}
                title={!isAdmin ? "Chỉ quản trị viên mới có thể reset mật khẩu" : undefined}
              >
                <KeyRound className="size-3" /> Reset MK
              </Button>
            </TableCell>
          </TableRow>
        )}
      />

      {/* Create user dialog */}
      <Dialog open={dialog === "create"} onOpenChange={() => setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tạo tài khoản mới</DialogTitle></DialogHeader>
          <CreateUserForm onSubmit={handleCreate} loading={saving} />
        </DialogContent>
      </Dialog>

      {/* Reset password dialog */}
      <Dialog open={dialog?.mode === "reset"} onOpenChange={() => setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset mật khẩu — {dialog?.user?.displayName}</DialogTitle>
          </DialogHeader>
          <form onSubmit={rSubmit(handleResetPassword)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mật khẩu mới</Label>
              <Input type="password" placeholder="Tối thiểu 6 ký tự" {...rReg("newPassword")} />
              {rErr.newPassword && <p className="text-xs text-destructive">{rErr.newPassword.message}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}