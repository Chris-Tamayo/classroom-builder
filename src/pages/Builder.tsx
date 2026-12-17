import { Link } from 'react-router-dom';
import { Calendar, ArrowRight } from 'lucide-react';
import { RouteFaq } from '@/components/RouteFaq';
import AppHeader from '@/components/AppHeader';
import { Seo } from '@/components/Seo';
import { ScheduleMakerTool } from '@/components/schedule/ScheduleMakerTool';

const Builder = () => {
  return (
    <div className="min-h-screen bg-background">
      <Seo path="/classroom-schedule-maker" />
      <AppHeader />

      <main className="container mx-auto px-4 py-6 max-w-6xl">

        {/* ─── Above the Tool: H1 + Intro ─── */}
        <header className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <Calendar className="h-8 w-8 text-primary" aria-hidden="true" />
            <h1 className="text-3xl font-bold sm:text-4xl">Free Class Schedule Maker</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed text-sm">
            Make your weekly class schedule in a couple of minutes with this free schedule builder and class schedule generator. Add each class with its days, times and room, see the whole week on a color-coded grid, and catch overlaps before registration. Then add it to Google Calendar or Apple Calendar, save it as your phone or laptop wallpaper, print it, or share a link. Free, no account, and nothing is uploaded.
          </p>
        </header>

        <ScheduleMakerTool showInlineActions />

        {/* ─── Below the Tool: SEO Content ─── */}
        <section className="mt-16 space-y-10 text-sm text-muted-foreground leading-relaxed max-w-4xl mx-auto" aria-label="About the class schedule maker">

          <div>
            <h2 className="text-xl font-semibold text-foreground mb-3">How to make a class schedule online</h2>
            <ol className="list-decimal list-inside space-y-2">
              <li><strong>Add your classes.</strong> Click <strong>Add class</strong> or click any empty slot on the grid. Use the M W F or T Th shortcuts for common patterns.</li>
              <li><strong>Check for conflicts.</strong> Overlapping classes appear side by side with a red outline so you can fix them before you register.</li>
              <li><strong>Compare options.</strong> Duplicate your plan into Plan B or Plan C to try different sections, then pick the week you like.</li>
              <li><strong>Put it everywhere.</strong> Add it to your calendar, save a lock-screen wallpaper, print it, or send the link to a friend or advisor.</li>
            </ol>
            <p className="mt-3">
              Want more detail? Read our step-by-step guide on <Link to="/blog/how-to-make-a-class-schedule" className="text-primary hover:underline">how to make a class schedule</Link>.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-foreground mb-3">Add your class schedule to Google Calendar or Apple Calendar</h2>
            <p className="mb-2">
              Enter the first and last day of your term and download one calendar file (.ics). It adds every class as a weekly repeating event with the room, instructor and an optional reminder, and it works with Apple Calendar on iPhone and Mac, Google Calendar and Outlook.
              Prefer Google Calendar on your phone? Each class also has its own button that opens Google Calendar already filled in.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-foreground mb-3">Save your schedule as a phone or laptop wallpaper</h2>
            <p className="mb-2">
              Choose a size for your phone lock screen, home screen, laptop or a printable image. Lock screen images leave room for the clock so your first class is never hidden. On a phone you can save straight to Photos.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-foreground mb-3">Built for high school, college and teachers</h2>
            <ul className="list-disc list-inside space-y-2">
              <li><strong>College students:</strong> plan course registration and compare backup schedules.</li>
              <li><strong>High school students:</strong> make a clean weekly timetable to keep on your phone.</li>
              <li><strong>Teachers and tutors:</strong> map classes, office hours and meetings on one grid to see your teaching load. Tutors and TAs can organize sessions across the week. Elementary teachers can use the <Link to="/blog/classroom-schedule-maker-elementary" className="text-primary hover:underline">elementary classroom schedule maker</Link>.</li>
              <li><strong>Course registration planning:</strong> map out possible schedules before registration opens and compare them with friends or your advisor.</li>
              <li><strong>Extracurricular planning:</strong> add clubs, sports, work shifts and study sessions alongside classes to see your full week.</li>
              <li><strong>Parent communication:</strong> share an image or link so parents know when you're in class.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-foreground mb-3">A free schedule builder for school and college</h2>
            <p className="mb-2">
              This free schedule builder works as a class schedule maker, a school schedule builder and a college schedule maker in one. Create a class schedule online in a couple of minutes instead of drawing a timetable by hand or fighting a spreadsheet.
            </p>
            <p className="mb-2">
              Many students use it as a course scheduler during registration: build Plan A with your first-choice sections, duplicate it, and swap in backups until every combination fits. Unlike a class schedule generator that picks sections for you, you stay in control of every class, and the conflict check tells you right away when two of them overlap.
            </p>
            <p>
              Because it runs in your browser, this online class scheduler needs no account, works on phones and laptops, and keeps your schedule private on your device.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-foreground mb-3">Why use ClassroomBuilder's class schedule maker?</h2>
            <ul className="list-disc list-inside space-y-2">
              <li><strong>Visual and color-coded:</strong> every class gets its own color, so your week is easy to scan.</li>
              <li><strong>Conflict detection:</strong> overlapping classes show side by side with a red outline.</li>
              <li><strong>Works with your calendar:</strong> one file adds every class to Google Calendar or Apple Calendar as a repeating event.</li>
              <li><strong>Wallpaper and print:</strong> lock-screen, laptop and printable sizes.</li>
              <li><strong>Backup plans:</strong> compare up to six schedules before you register.</li>
              <li><strong>Flexible hours:</strong> the grid fits early mornings, evening classes, weekend classes and labs of any length.</li>
              <li><strong>Free and private:</strong> no sign-up, and your schedule is never uploaded.</li>
            </ul>
          </div>

          <RouteFaq path="/classroom-schedule-maker" />

          {/* Internal Links */}
          <div className="pt-8">
            <h2 className="text-xl font-semibold text-foreground mb-3">More Free Teacher & Student Tools</h2>
            <p className="mb-4">
              ClassroomBuilder offers a growing set of free tools designed for teachers and students. Check out our other tools:
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Link to="/random-group-generator" className="group block rounded-lg border border-border p-4 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  Random Group Generator
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </h3>
                <p className="text-muted-foreground text-sm mt-1">
                  Split your class into fair, randomized groups with smart pair avoidance. Drag-and-drop editing and CSV export — free for teachers.
                </p>
              </Link>
              <Link to="/random-name-picker" className="group block rounded-lg border border-border p-4 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  Random Name Picker
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </h3>
                <p className="text-muted-foreground text-sm mt-1">
                  Randomly pick one or more students from your class list with a fun spin animation. Great for participation and games.
                </p>
              </Link>
              <Link to="/seating-chart-generator" className="group block rounded-lg border border-border p-4 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  Seating Chart Generator
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </h3>
                <p className="text-muted-foreground text-sm mt-1">
                  Create a randomized classroom seating chart with drag-and-drop editing, lock seats, and PNG export.
                </p>
              </Link>
            </div>
          </div>

        </section>
      </main>
    </div>
  );
};

export default Builder;
