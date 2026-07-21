import { motion } from "framer-motion";

const isMobile = () =>
  typeof window !== "undefined" && window.innerWidth < 768;

const desktopVariants = {
  initial: {
    opacity: 0,
    clipPath: "inset(0% 0% 100% 0%)",
  },
  animate: {
    opacity: 1,
    clipPath: "inset(0% 0% 0% 0%)",
  },
  exit: {
    opacity: 0,
    clipPath: "inset(100% 0% 0% 0%)",
    transition: { duration: 0.4, ease: [0.76, 0, 0.24, 1] },
  },
};

const mobileVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit:    { opacity: 0, transition: { duration: 0.2 } },
};

const desktopTransition = { duration: 0.65, ease: [0.76, 0, 0.24, 1] };
const mobileTransition  = { duration: 0.28, ease: "easeOut" };

const MotionWrapper = ({ children }) => {
  const mobile = isMobile();

  return (
    <motion.div
      variants={mobile ? mobileVariants : desktopVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={mobile ? mobileTransition : desktopTransition}
      style={{ minHeight: "100%" }}
    >
      {children}
    </motion.div>
  );
};

export default MotionWrapper;
