import { Button } from "../ui/button";
import { useAuthStore } from "@/stores/useAuthStore";
import { useNavigate } from "react-router";

// redirectTo: sau khi logout sẽ chuyển về đâu (mặc định về trang chủ)
const Logout = ({ redirectTo = "/" }) => {
  const { signOut } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await signOut();
      navigate(redirectTo);
    } catch (error) {
      console.error(error);
    }
  };

  return <Button variant="outline" onClick={handleLogout}>Logout</Button>;
};

export default Logout;
