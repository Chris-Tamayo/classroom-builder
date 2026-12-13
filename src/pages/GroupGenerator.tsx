import { Link } from 'react-router-dom';
import { Users, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import AppHeader from '@/components/AppHeader';
import { Seo } from '@/components/Seo';
import { RouteFaq } from '@/components/RouteFaq';
import { GroupMakerTool } from '@/components/groups/GroupMakerTool';

const GroupGenerator = () => {
  return (
    <div className="min-h-screen bg-background">
      <Seo path="/random-group-generator" />
      <AppHeader />

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>

          {/* ─── Above the Tool: H1 + Intro ─── */}
          <header className="text-center mb-10">
            <div className="inline-flex items-center gap-2 mb-3">
              <Users className="h-8 w-8 text-primary" aria-hidden="true" />
              <h1 className="text-3xl font-bold sm:text-4xl">Random Group Generator for Teachers</h1>
            </div>
            <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              Need to split your class into fair, randomized groups? This free random group generator for teachers lets you paste a student list, choose your group size, and instantly create balanced teams. It remembers past groupings so the same students aren't paired together every time, can keep certain students apart, and skips anyone who is absent — saving you time and keeping collaboration fresh. No sign-up, no ads, and your data never leaves your browser.
            </p>
          </header>

          <GroupMakerTool />

          {/* ─── Below the Tool: SEO Content ─── */}
          <section className="mt-16 space-y-10 text-sm text-muted-foreground leading-relaxed" aria-label="About the random group generator for teachers">

            {/* How It Works */}
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-3">How Does This Random Group Generator Work?</h2>
              <p className="mb-2">
                Using the random group generator for teachers is simple: paste your class roster (one name per line), choose whether you want a fixed number of groups or a minimum number of students per group, and hit <strong>Generate Groups</strong>.
              </p>
              <p className="mb-2">
                Under the hood, the tool uses a <a href="https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 hover:text-primary/80">Fisher-Yates shuffle</a> — a mathematically proven algorithm that ensures every possible arrangement is equally likely. Students are then distributed evenly across groups so no team is significantly larger than another.
              </p>
              <p>
                The tool also includes <strong>smart pair avoidance</strong>: when you click <strong>Use these groups</strong>, it remembers who worked together (up to your last 20 rounds) and rearranges future groups to avoid repeating those pairs. Add <strong>keep apart</strong> or <strong>keep together</strong> rules for specific students, and tap anyone who is absent to leave them out for the day.
              </p>
            </div>

            {/* Use Cases */}
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-3">Use Cases in the Classroom</h2>
              <ul className="list-disc list-inside space-y-2">
                <li><strong>Group projects:</strong> Quickly assign fair teams for research presentations, science labs, or group essays.</li>
                <li><strong>Discussion groups:</strong> Rotate literature circles, Socratic seminars, or peer review partners so students hear diverse perspectives.</li>
                <li><strong>Lab partners:</strong> Pair students for chemistry, biology, or computer science labs without repeating the same partners.</li>
                <li><strong>Jigsaw activities:</strong> Split students into expert groups and then reassemble them into mixed teaching groups.</li>
                <li><strong>Team-building activities:</strong> Create random teams for classroom games, competitions, or icebreakers.</li>
                <li><strong>Substitute teacher prep:</strong> Leave a class roster and let the sub generate groups instantly — no planning needed.</li>
              </ul>
            </div>

            {/* Benefits */}
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-3">Benefits of Using ClassroomBuilder's Group Generator</h2>
              <ul className="list-disc list-inside space-y-2">
                <li><strong>Truly random & fair:</strong> Fisher-Yates ensures no bias — every arrangement has equal probability.</li>
                <li><strong>Smart pair avoidance:</strong> Automatically avoids repeating the same student pairs from recent sessions.</li>
                <li><strong>Keep students apart or together:</strong> Set rules once and every new round respects them.</li>
                <li><strong>Absent students:</strong> Tap a name to leave them out today without editing your class list.</li>
                <li><strong>Drag-and-drop editing:</strong> Manually move students between groups after generating to accommodate special needs.</li>
                <li><strong>Present mode:</strong> Show the groups full screen on your projector or board.</li>
                <li><strong>Export options:</strong> Copy results to clipboard or download as a CSV file for Google Sheets, Excel, or your LMS.</li>
                <li><strong>100% private:</strong> All processing happens in your browser — student names are never uploaded to a server.</li>
                <li><strong>No account required:</strong> Free to use instantly, no sign-up or login needed.</li>
              </ul>
            </div>

            <RouteFaq path="/random-group-generator" heading="Frequently Asked Questions" />

            {/* Internal Links */}
            <div className="border-t border-border pt-8">
              <h2 className="text-xl font-semibold text-foreground mb-3">More Free Teacher Tools</h2>
              <p className="mb-4">
                ClassroomBuilder offers a growing set of free tools designed for teachers and students. Check out our other tools:
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Link to="/random-name-picker" className="group block rounded-lg border border-border p-4 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    Random Name Picker
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </h3>
                  <p className="text-muted-foreground text-sm mt-1">
                    Randomly pick one or more students from your class list with a fun spin animation. Great for participation and games.
                  </p>
                </Link>
                <Link to="/classroom-schedule-maker" className="group block rounded-lg border border-border p-4 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    Schedule Builder
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </h3>
                  <p className="text-muted-foreground text-sm mt-1">
                    Build a color-coded weekly class schedule and add it to Google or Apple Calendar — free, no sign-up required.
                  </p>
                </Link>
              </div>
            </div>

          </section>
        </motion.div>
      </main>
    </div>
  );
};

export default GroupGenerator;
