import { Link } from "react-router-dom";

const Sidebar = ({ role }) => {
  return (
    <div style={styles.side}>
      <Link to={`/${role}/home`}>Home</Link>
      <Link to={`/${role}/profile`}>Profile</Link>
    </div>
  );
};

const styles = {
  side: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    padding: "15px",
    background: "#eef",
  },
};

export default Sidebar;
