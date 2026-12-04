import { Link } from "react-router-dom";
import { ChevronRight, HardDrive } from "lucide-react";
import type { DrivePathItem } from "../../services/drive";

export default function DriveBreadcrumbs({ path }: { path: DrivePathItem[] }) {
  return (
    <nav className="drive-breadcrumbs" aria-label="Đường dẫn thư mục">
      <Link to="/drive" className={path.length === 0 ? "current" : ""}>
        <HardDrive size={15} /> <span>My Drive</span>
      </Link>
      {path.map((item, index) => {
        const isCurrent = index === path.length - 1;
        return <span className="drive-crumb" key={item.id}>
          <ChevronRight size={15} aria-hidden="true" />
          {isCurrent
            ? <span className="current" aria-current="page">{item.name}</span>
            : <Link to={`/drive/folders/${item.id}`}>{item.name}</Link>}
        </span>;
      })}
    </nav>
  );
}
