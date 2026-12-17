import { Routes, Route, Navigate } from 'react-router-dom';
import Index from './pages/Index';
import Builder from './pages/Builder';
import GroupGenerator from './pages/GroupGenerator';
import RandomNamePicker from './pages/RandomNamePicker';
import HowToGroupStudents from './pages/HowToGroupStudents';
import HowToMakeClassSchedule from './pages/HowToMakeClassSchedule';
import SeatingChart from './pages/SeatingChart';
import NoRepeatGroupGenerator from './pages/NoRepeatGroupGenerator';
import ElementarySchedule from './pages/ElementarySchedule';
import NotFound from './pages/NotFound';
import ScrollToTop from './components/ScrollToTop';
import SiteFooter from './components/SiteFooter';

/**
 * Every page of the site. Shared by the browser app (src/App.tsx) and the build-time renderer
 * (src/entry-server.tsx), so the static HTML always matches what visitors see.
 */
export const AppRoutes = () => (
  <>
    <ScrollToTop />
    <Routes>
      <Route path="/" element={<Index />} />
      <Route path="/classroom-schedule-maker" element={<Builder />} />
      <Route path="/random-group-generator" element={<GroupGenerator />} />
      <Route path="/random-name-picker" element={<RandomNamePicker />} />
      <Route path="/seating-chart-generator" element={<SeatingChart />} />
      <Route path="/blog/how-to-randomly-group-students" element={<HowToGroupStudents />} />
      <Route path="/blog/randomly-group-students" element={<Navigate to="/blog/how-to-randomly-group-students" replace />} />
      <Route path="/blog/how-to-make-a-class-schedule" element={<HowToMakeClassSchedule />} />
      <Route path="/blog/random-group-generator-no-repeat" element={<NoRepeatGroupGenerator />} />
      <Route path="/blog/classroom-schedule-maker-elementary" element={<ElementarySchedule />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    <SiteFooter />
  </>
);

export default AppRoutes;
