import styles from '../styles/EducationThought.module.css';
import { trackUmamiEvent } from '../../utils/analytics';

const thoughtSlug = 'paulo-freire-pedagogy-of-the-oppressed';

function SourceLink({ href, citation, children }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackUmamiEvent('education-citation-open', {
                slug: thoughtSlug,
                citation,
            })}
        >
            {children}
        </a>
    );
}

function PauloFreireEssay() {
    return (
        <>
            <p>
                I met a woman last summer (2025) in San Francisco:{' '}
                <SourceLink href="https://www.linkedin.com/in/enaveed/" citation="ezza-linkedin">
                    Ezza
                </SourceLink>
                . She was hosting a picnic for folks interested in education who were in the Bay
                Area. At the time, I was interning in the Bay, so I jumped at the chance and went.
                It was a unique opportunity for two reasons: 1) people were showing me what career
                paths were possible in education and 2) I could nerd out about education with people
                who also read and listen to education content. Safe to say, I knew that I’d want to
                stay in touch with this community.
            </p>

            <figure className={styles.freireFigure}>
                <img
                    src="/assets/education/freire-summer-picnic.png"
                    alt="Education community members gathered on picnic blankets in a San Francisco park"
                    loading="lazy"
                    decoding="async"
                />
                <figcaption>Summer 2025</figcaption>
            </figure>

            <p>
                When the invite came around for a fall 2026 picnic, I RSVP’d yes and did the
                pre-read:{' '}
                <SourceLink
                    href="https://share.google/B9wlfd7eql45VuQco"
                    citation="freire-original-reading"
                >
                    Paulo Freire, Pedagogy of the Oppressed
                </SourceLink>
                . I actually ended up disliking the piece quite a lot, but it did exactly what a
                reading should do: make you think.
            </p>

            <figure className={`${styles.freireFigure} ${styles.freirePortrait}`}>
                <img
                    src="/assets/education/freire-fall-picnic.png"
                    alt="Friends jumping together beside a picnic blanket at the fall education gathering"
                    loading="lazy"
                    decoding="async"
                />
                <figcaption>Fall 2026</figcaption>
            </figure>

            <p>
                A quick synopsis so you have enough context: the chapter discusses the idea of
                “banking” education where teachers simply deposit information into students.
                Students then only ever look to receive information and thus never teach the
                teachers. At the end, Freire proposes a new model: a student-teacher/teacher-student
                model where both students and teachers are equally learning and participating in
                cultivating the student experience.
            </p>

            <p>Quickly, here are my thoughts:</p>

            <ul className={styles.freireThoughts}>
                <li>
                    The age-range for this new style of education is never outlined. This approach
                    falls cavernously short when teaching simple addition to 1st graders, but has
                    more ground to stand on when discussed in the context of a late high schooler.
                </li>
                <li>
                    It makes sense. When I was reading, I thought “yes, yes, but don’t people know
                    this?” It’s the same principle as kids: students educate their teacher in the
                    same way that children educate their parents. There are learnings to be had on
                    both sides, but both parties must be willing to receive new perspectives.
                </li>
                <li>
                    In the age of “banking” education vs. student-teacher/teacher-student education,
                    the answer to which is better goes back to the fundamental question of why we
                    educate students (which I wrote about in the first section{' '}
                    <SourceLink
                        href="/engineer/education/thoughts/americas-education-crisis"
                        citation="americas-education-crisis"
                    >
                        here
                    </SourceLink>
                    ). If our goal is to create model citizens, then what does a model citizen mean?
                    Someone who knows all our history and biology or someone who brings new
                    perspectives to the 10% of history that they do know? Somewhere in the middle?
                </li>
                <li>
                    Freire proposes the student-teacher/teacher-student style of education as being
                    “liberation-oriented”; focusing on liberation makes this approach vastly
                    superior in combating oppression. Of all his points, this one I agree with the
                    most. Oppression is baked into a process where all students do is accept
                    deposited information - it’s baked into the already built set of
                    &quot;deposited information”
                </li>
            </ul>

            <p>
                How this changed my thinking going forward: I believe a balance between both models
                is an ideal way to run a school. As students get older and start producing more
                independent thoughts related to the material, we must ensure that teachers are
                willing to accept these ideas and transform their understanding accordingly.
                Students bring the future and we must be willing to accept what comes with it.
            </p>

            <p>
                In practice, this could look like this: if 4 weeks are allocated to learn a set of
                content, 2 of the weeks are built around “depositing” information and the remaining
                2 are guided exploration of curiosities within the space. The hope is that the time
                allocated to students exploring is net positive relative to how much they could have
                gained had they been simply gaining new information. Essentially, I hypothesize that
                increasing the quantity of information students have has diminishing returns in
                their ability to meaningfully contribute to society.
            </p>
        </>
    );
}

export default PauloFreireEssay;
