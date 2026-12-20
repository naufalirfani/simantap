import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import CustomSelect from "./CustomSelect";

const ROLE_META = {
  pegawai: { label: "Mode: Pegawai" },
  konselor: { label: "Mode: Konselor Talenta" },
  verifikator: { label: "Mode: Verifikator Pengajuan" },
  penempatan: { label: "Mode: Penempatan Talenta" },
};

const RoleSwitcher = ({ className = "" }) => {
  const {
    user,
    isKonselor,
    isVerifikator,
    hasPenempatanAccess,
    activeRole,
    selectActiveRole,
  } = useAuth();
  const navigate = useNavigate();

  const isAdmin = user?.role === "Super Admin" || user?.role === "Admin";

  const roleOptions = useMemo(() => {
    const opts = [{ value: "pegawai", label: ROLE_META.pegawai.label }];
    if (isKonselor) {
      opts.push({ value: "konselor", label: ROLE_META.konselor.label });
    }
    if (isVerifikator) {
      opts.push({ value: "verifikator", label: ROLE_META.verifikator.label });
    }
    if (hasPenempatanAccess) {
      opts.push({ value: "penempatan", label: ROLE_META.penempatan.label });
    }
    return opts;
  }, [isKonselor, isVerifikator, hasPenempatanAccess]);

  if (isAdmin || roleOptions.length <= 1) {
    return null;
  }

  const currentValue = roleOptions.some((o) => o.value === activeRole)
    ? activeRole
    : "pegawai";

  const handleRoleChange = (nextRole) => {
    if (!nextRole || nextRole === currentValue) return;
    selectActiveRole(nextRole);

    if (nextRole === "konselor") {
      navigate("/konselor");
    } else if (nextRole === "verifikator") {
      navigate("/verifikator");
    } else if (nextRole === "penempatan") {
      navigate("/penempatan-portal");
    } else {
      navigate(`/detail-pegawai/${user?.nip}`);
    }
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <CustomSelect
        value={currentValue}
        onChange={handleRoleChange}
        options={roleOptions}
        className="w-56"
        buttonClassName="font-semibold text-[#3085d6] dark:text-blue-200 border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-900/40"
      />
    </div>
  );
};

export default RoleSwitcher;
