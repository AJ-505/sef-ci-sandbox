# Student Affairs research: Nigerian university data, employability and early warning

Prepared for the Student Experience Framework (SEF), Pan-Atlantic University (PAU), Ibeju-Lekki, Lagos.
Date: 12 December 2026.

This report answers five questions. It covers the fifteen touchpoints, employability, early intervention, new ideas, and demo data. It cites a source for every claim that is specific to Nigeria or PAU. Claims I could not verify are marked **unverified**.

---

## Summary: the ten findings that matter most

1. **Three different attendance numbers are in play.** PAU's own handbook requires 80% attendance to sit an exam. The NUC benchmark that most Nigerian universities apply is 75%. The code uses 85% (`ATTENDANCE_FLOOR`). The handbook also allows a 65% floor when a student was kept out of class for fee default. The product must model the reason, not just the percentage. [PAU Handbook 2024/2025, p.18; NUC 75% benchmark]

2. **Course registration is the earliest academic signal.** PAU gives three weeks from resumption to register, plus two weeks to amend. A dean will not approve registration until the student has met a mentor. A student who has not registered by week three is already in trouble, before any attendance data exists. [PAU Handbook, p.15]

3. **Money is the strongest early warning at a private university.** PAU's School Fee Plan requires 50% before the semester and the balance one month before exams. A breach means no class or library access, and unpaid fees mean no exam. The bursary ledger belongs in the risk engine. [PAU Handbook, p.16-17]

4. **Academic standing has a hard cliff at CGPA 1.5.** Below 1.5 the student is on probation. One more semester below 1.5 and the student is withdrawn. This must fire as critical the day results post. [PAU Handbook, p.19; NUC BMAS]

5. **Health, counselling, chaplaincy and religion are sensitive personal data under the Nigeria Data Protection Act 2023.** Section 65 lists health status, religious belief, race and ethnic origin as sensitive. Section 30 limits when such data may be processed. Screens must default to count only. [NDPA 2023 s.30, s.65]

6. **A cross-unit student view is a disclosure, and disclosure needs explicit consent.** Section 30(1)(d) lets an educational or religious non-profit process sensitive data for its members, but not disclose it outside the entity without explicit consent. An officer in another unit reading a counselling note is a disclosure. "Restricted" is a legal control, not good manners.

7. **PAU already has the right internal precedent.** The drug testing policy says results "will be kept separate from the student's record". That is exactly the "count only, never content" rule the product needs. Copy it, do not invent it. [PAU Handbook, Drug Testing Policy, p.44]

8. **Nigerian employers screen on degree class and NYSC before they look at skills.** KPMG Nigeria states a minimum of Second Class Upper. Most graduate programmes ask for a 2:1, an NYSC discharge or exemption certificate, and an age around 26 to 28. An employability score that ignores degree class and NYSC readiness will mislead students. [KPMG Nigeria; TPI graduate programme list]

9. **Employers say the real gap is soft skills and exposure, not theory.** In a 2026 Nigerian survey, only 40.1% of employers rated graduates well prepared for work, 57.1% said tertiary institutions do not prepare students for the workforce, and 88.8% said industry exposure is very or extremely important. Work experience must carry the largest weight in any index we build. [Proten International, 2026]

10. **Hostel life is optional at PAU, so "on campus" is never safe to assume.** Students may live with family or off campus, which creates a commuter group with its own travel, cost and isolation risks. Chaplaincy and the museum are real signal sources too: the museum already runs verified programmes with Ibeju-Lekki schools and a local orphanage. [PAU Handbook, p.36; YSMA]

---

## A. The fifteen touchpoints

### How to read this section

- **Holds**: field (unit, range, how often it changes).
- **Officer sees**: the details Student Affairs wants on one screen.
- **Director sees**: two to four numbers for the whole university.
- **Privacy**: Open (team may see), Restricted (count only, never content), Never (do not store or show).

Two Nigerian facts apply throughout. The CGPA scale is 5.0: A is 70 to 100 and 5.0 points, B is 60 to 69.9 and 4.0, C is 50 to 59.9 and 3.0, D is 45 to 49.9 and 2.0, F is 0 to 44.9 and 0.0 [PAU Handbook, p.19]. The usual degree bands are First Class 4.50 to 5.00, Second Class Upper 3.50 to 4.49, Second Class Lower 2.40 to 3.49, Third Class 1.50 to 2.39, Pass 1.00 to 1.49. These bands agree across published sources, but the Registry should confirm PAU's table [OpenEduCat; Monoed].

### 1. Student Information System (SIS)

- **Holds:** student number; programme; year (1 to 5); registered courses (code, units 1 to 4, once per semester); attendance per course (0 to 100%, daily); continuous assessment (0 to 40, two to four times per semester); grade and grade point (A to F, once per semester); CGPA (0.00 to 5.00, per semester); standing (good, probation, withdrawn); carryover list.
- **Officer sees:** CGPA and band; courses below 80% attendance; weak assessment; carryover count; registration complete; mentor sign-off.
- **Director sees:** share below 2:1; share below the floor; count who cannot sit an exam; count on probation; registration completion by school.
- **Warning signs:** attendance below 80%; a missed assessment; CGPA below 1.5; a second carryover in the same course; no registration by week three.
- **Privacy:** Open. Exam eligibility is safe for any officer.
- **Note:** the code floor is 85%, but PAU publishes 80%. Use 85% as an internal warning and 80% as the rule. Never show staff two numbers.

### 2. Student Affairs Portal

- **Holds:** request (type, opened, closed, owner); conduct case (type, sanction, status); deferment (reason code, dates); ID card status; grievance (type, stage); parent or sponsor contact log.
- **Officer sees:** open requests and age; last sanction; deferment status; open grievance; last contact attempt.
- **Director sees:** open requests; median days to close; repeat conduct cases; deferments; grievances past due.
- **Warning signs:** three requests in 30 days (unmet need); a grievance that escalated; a repeat conduct case; a mid-semester deferment request.
- **Privacy:** Open, except conduct and grievance text, which are Restricted. The case may be shown. The narrative may not.

### 3. Medical Centre

- **Holds:** visit date; reason code (malaria, typhoid, respiratory, injury, stress); outcome (treated, referred, sick bay); referral destination; chronic flag (Restricted); HMO plan; appointment adherence.
- **Officer sees:** visits in 90 days; last visit; open referral; missed follow-up; HMO active; chronic care due.
- **Director sees:** visits per 100 students; top five reason codes; referral rate; repeat visits; missed appointments.
- **Warning signs:** three visits in 30 days; the same reason three times; a missed chronic follow-up; a referral never closed.
- **Privacy:** Restricted, count and date only. The code already drops clinic notes on the server, which is correct.
- **Nigerian specifics:** malaria and typhoid claims dominate campus clinics, and many students self-medicate first. PAU warns against self-medication and links it to drug testing. Health insurance is compulsory and runs through an HMO [PAU Handbook, p.21; NHIA TISHIP].

### 4. Counselling Services

- **Holds:** session date; duration; mode; concern code (academic, family, relationship, anxiety, depression, financial, grief); risk level (low, medium, high); referral in or out; follow-up date. Notes stay with the counsellor.
- **Officer sees:** whether engaged; sessions attended; next appointment; risk band only; referral status.
- **Director sees:** share of students seen; wait to first session; did-not-attend rate; high-risk count; referral conversion.
- **Warning signs:** first appointment missed; drop-out after two sessions; a high-risk flag; a hospital referral left open.
- **Privacy:** Restricted, count only. A reveal must be audited, which the code already models.
- **Nigerian specifics:** stigma pushes students to the clinic with body complaints first. Depression is common in student samples: 26.5% at Gombe State University, 51.1% of optometry students across ten universities, and 54.6% of Ebonyi medical students. These are study figures, not a national rate [Gombe 2026; Optometry 2026; Ebonyi 2026].

### 5. Residence Life

- **Holds:** hall; room; bed; occupancy; check-in and out; hall council role; welfare check (date, outcome code); maintenance ticket (type, opened, closed); incident (noise, security, roommate); utility complaint.
- **Officer sees:** hall and room; days since last welfare contact; open tickets; incidents; hall council role.
- **Director sees:** occupancy; share of rooms with an open ticket; median ticket age; incidents per 100 residents; welfare checks done on time.
- **Warning signs:** repeat maintenance in one room; weeks with no contact; a security incident; unpaid hall fees; a student who never leaves the hall.
- **Privacy:** Occupancy is Open. Welfare checks are Restricted.
- **Nigerian specifics:** power and water are daily realities, and one generator fault produces a cluster of complaints. PAU halls are single sex. Hostel is not compulsory, so commuter is a real category [PAU Handbook, p.36].

### 6. Student Clubs

- **Holds:** club; category; role (member, executive, president); join date; dues paid; meetings attended; events attended.
- **Officer sees:** clubs joined; leadership role; last activity; attendance rate; dues status.
- **Director sees:** active membership rate; clubs per 100 students; event attendance; number of leaders; dormant clubs.
- **Warning signs:** drops every club at once; unpaid dues with no activity; a leader with falling attendance; a club with no event all semester.
- **Privacy:** Open.
- **Verified PAU detail:** a new club needs a letter to the Director of Student Affairs, 10 members with matriculation numbers, a session plan, and a faculty moderator. That gives a clean approval record to store [PAU Student Governance Framework].

### 7. Student Council

- **Holds:** candidacy; votes (aggregate only); position; term; session attendance; motion (title, status); budget and spend; recall event.
- **Officer sees:** position and term; session attendance; open motions that affect students.
- **Director sees:** turnout; contested seats; sessions held; resolutions closed.
- **Warning signs:** very low turnout; missed sessions; a conflict of interest with a conduct case.
- **Privacy:** Open. Votes are never stored against a name.
- **Verified PAU detail:** the framework names five officers: Chairperson, Vice Chairperson, Secretary, Finance Officer and Student Activities Officer. The code models seven different positions. Align the labels before staff see them [PAU Student Governance Framework].

### 8. Sports and Recreation

- **Holds:** sport; team; selection status; fixtures played; injury flag (detail Restricted); recreation check-ins; event registration.
- **Officer sees:** sports played; last participation; team role; injury flag without detail.
- **Director sees:** participation rate; fixtures played and won; facility use; injury count.
- **Warning signs:** participation stops; an injury with no return date; no recreation and no club at all.
- **Privacy:** Open. Injury detail is Restricted.
- **Verified PAU detail:** football, basketball, tennis, volleyball and table tennis run for men and women, with Inter-Hostel Games, Battle of the Cohorts, Inter-University Games, Coupe De Escriva, the Chess Community, Games Night and a 10km PAU Marathon [PAU sports page].

### 9. Work-Study Programme

- **Holds:** role; unit; hours per week (cap about 20); shifts logged; stipend amount and status; bank details (Restricted); supervisor rating; punctuality.
- **Officer sees:** role and unit; hours this month; punctuality; supervisor comment; stipend paid.
- **Director sees:** number on the scheme; total hours; cost; completion rate; units served.
- **Warning signs:** hours above the cap (money pressure and less study time); missed shifts; a delayed stipend; a request for more hours.
- **Privacy:** Role and hours are Open. Bank details are never shown. Stipends are Restricted to Finance.

### 10. Community Service

- **Holds:** project; partner; role; hours logged; date; supervisor sign-off; voluntary or sanctioned hours.
- **Officer sees:** hours this session; projects; last activity; sign-off pending.
- **Director sees:** total hours; students engaged; partner count; sanctioned hours completed.
- **Warning signs:** sanctioned hours not done (this blocks clearance); volunteering stops; one project with no follow-up.
- **Privacy:** Open. The reason for sanctioned hours is Restricted, because it comes from a conduct case.
- **Nigerian specifics:** PAU uses community service as a sanction at 20 or 40 hours, done within two weeks or one month, inside or outside the university [PAU Handbook, p.40].
### 11. Mentoring Programme

- **Holds:** mentor; meetings (date, duration); topic code; mentee feedback; attendance; mentor capacity.
- **Officer sees:** mentor name; meetings this semester; last meeting; registration sign-off; flags raised.
- **Director sees:** share matched; meetings per student; share with zero meetings; flags raised; mentor load.
- **Warning signs:** zero meetings; no sign-off at registration; repeated flags from one mentor.
- **Privacy:** Attendance is Open. Session notes are Restricted.
- **Verified PAU detail:** every student has a mentor, usually faculty or staff. The mentor signs off before course registration, and a dean will not approve registration without it. The meeting is a hard gate [PAU Handbook, p.13 and p.15].

### 12. Student Feedback Surveys

- **Holds:** survey; wave; question; response (1 to 5); free text (Restricted); segment (school, year, residence).
- **Officer sees:** latest pulse score; trend; themes without names; response rate.
- **Director sees:** response rate; mean score by domain; top three themes; change since the last wave.
- **Warning signs:** a sharp drop in wellbeing items; free text that mentions leaving, harm or money; falling belonging.
- **Privacy:** Individual answers are Restricted. Aggregates are Open. Free text is never attributed.

### 13. Careers and Employability (the 13th touchpoint)

- **Holds:** CV version and review date; mock interview score; guidance sessions; fairs attended; employer talks; applications; interviews; offers; SIWES placement; internship; NYSC status; outcome at 6 and 12 months after NYSC; portfolio or LinkedIn review.
- **Officer sees:** placement status; last CV review; mock score; applications and interviews; offers; the single next action.
- **Director sees:** share placed; employer contacts; applications per student; offer rate; outcome response rate.
- **Warning signs:** final year with no CV; no application by mid-year; repeated rejections with no coaching; no placement by the end of the penultimate year.
- **Privacy:** Open to the careers team. Salary and offer detail are Restricted.

### 14. Chaplaincy

- **Holds:** attendance at mass and chaplaincy activities; programme attendance (Personal Development Series, retreats); pastoral conversation (date only); volunteer role; referral to counselling (count only).
- **Officer sees:** engaged yes or no; last contact; programme attendance; referral in progress.
- **Director sees:** participation rate; programme attendance; referrals to counselling.
- **Warning signs:** withdrawal from a community the student used to attend; a bereavement request; a sudden stop.
- **Privacy:** Restricted, count only. Religion is never shown or inferred.
- **Verified PAU detail:** chaplaincy is entrusted to the Catholic Prelature of Opus Dei, and the campus has a Catholic chapel. Priests are available by appointment. This is a Catholic service open to all, not a record of any student's faith [PAU Handbook, p.21].

### 15. Yemisi Shyllon Museum of Art

- **Holds:** visit date; programme (tour, workshop, Art Appreciation); class booking; volunteer or docent role; research use.
- **Officer sees:** visits; last visit; programme role.
- **Director sees:** student visits; class bookings; student volunteers; reach to local schools.
- **Warning signs:** none for risk. Low engagement here is an opportunity.
- **Privacy:** Open.
- **Verified PAU detail:** the museum opened in 2019 with over 1,000 donated works, and admission is free. It runs an Art Appreciation Programme with Iwerekun Community High School in Lakowe and Idata Ilagbo Community Senior High School, and hosted children from the RACO orphanage in Ibeju-Lekki with PAU Community Service Project students [YSMA; Wikipedia].

### Sources for section A

- PAU Student Handbook 2024/2025 (PDF, official): https://raw.githubusercontent.com/Pan-AtlanticUniversity/student-affairs-site/HEAD/UI/src/assets/docs/Student%20Handbook%202024_2025.pdf
- PAU Student Governance Framework (PDF, official): https://pau.edu.ng/pau-uploads/Student%20Governance%20Framework%20-%200.3.1.1.pdf (archived copy: http://web.archive.org/web/2024id_/https://pau.edu.ng/pau-uploads/Student%20Governance%20Framework%20-%200.3.1.1.pdf)
- PAU student affairs site, sports page: https://github.com/Pan-AtlanticUniversity/student-affairs-site/blob/HEAD/UI/src/components/sports/index.tsx
- NUC benchmark on 75% attendance (secondary): https://www.idosr.org/wp-content/uploads/2018/11/IDOSR-JCAS-3143-50-2018.-OB.pdf
- NUC BMAS, minimum CGPA 1.5: https://nuc.edu.ng/wp-content/uploads/2015/09/Sciences%20Draft%20BMAS.pdf
- Federal University Dutse senate restates 75% rule: https://myschool.ng/news/fud-senate-reiterates-75-mandatory-lecture-attendance-for-students
- Degree bands (secondary): https://openeducat.org/gradebook/nigeria/university/ and https://monoed.africa/blog/grading-system-nigeria-universities-polytechnics
- NDPA 2023, section 30: https://techmeetslaw.org/laws/data-protection-act-2023/section-30-ndpa/
- NHIA TISHIP: https://www.nhia.gov.ng/service/car-insurance/
- Depression, Gombe State University (2026): https://doi.org/10.1007/s44192-026-00580-8
- Depression, optometry students (2026): https://doi.org/10.1371/journal.pone.0336195
- Depression, Ebonyi State University medical students (2026): https://doi.org/10.1007/s44192-026-00496-3
- YSMA: https://ysma.pau.edu.ng/the-yemisi-shyllon-museum-of-art/ and https://ysma.pau.edu.ng/visit/
- YSMA local programmes: https://ysma.pau.edu.ng/programme/iwerekun-community-high-school-lakowe/ and https://ysma.pau.edu.ng/programme/idata-ilagbo-community-senior-high-school/ and https://ysma.pau.edu.ng/programme/ysma-hosts-the-rural-area-for-christ-outreach-orphanage-raco-ibeju-lekki/
- PAU on Wikipedia: https://en.wikipedia.org/wiki/Pan-Atlantic_University

---

## B. Employability

### B1. How researchers and universities measure graduate employability

Three frameworks matter here.

**USEM (Yorke and Knight, 2004).** Employability rests on understanding, skills, efficacy beliefs and metacognition. A student who knows the subject and has the skills still fails to get work if they do not believe they can, or cannot reflect on their own performance. The practical lesson: confidence shows up as behaviour, such as returning for a second mock interview.

**CareerEDGE (Dacre Pool and Sewell, 2007).** Five elements: career development learning, experience of work and life, degree subject knowledge, generic skills, and emotional intelligence. They combine into self-efficacy, self-confidence and self-esteem. This is the closest match to our data, because each element maps to a touchpoint.

**Graduate Outcomes (HESA, UK).** A national survey taken about 15 months after graduation. It reports employment, further study, unemployment, the skill level of the job and the salary band.

| Indicator | What it measures | Source |
| --- | --- | --- |
| Employment status | Employed, studying, unemployed, other | Graduate survey |
| Time to first job | Months from graduation to first offer | Survey or platform |
| Work experience | SIWES, internship, part-time, volunteering | Institution record |
| Career activity | CV review, coaching, mock interview | Careers service |

### B2. What employers in Nigeria look for

**The degree class filter comes first.** KPMG Nigeria's graduate programme states a minimum Second Class Upper degree in any discipline, with a transcript. The wider market follows: a current list of Nigerian graduate trainee programmes states that most ask for a first degree, usually Second Class Upper, an NYSC discharge or exemption certificate, and an age limit of about 26 to 28. Some banks accept Second Class Lower for specific tracks, so the cut-off is a filter, not a law. [KPMG Nigeria; TPI]

A student at 3.49 CGPA is one grade point away from the most common employer filter. The system should show that gap in plain words, early, while there is still time to fix it.

**The employers that recruit graduates in Lagos** fall into four groups:

- **Banks and financial services:** GTBank, Zenith, First Bank, UBA, Access, Sterling, Stanbic IBTC, FCMB, Providus.
- **Audit, tax and consulting:** KPMG, PwC, EY, Deloitte, Accenture.
- **Consumer goods, telecoms and technology:** Nestlé, Unilever, Nigerian Breweries, Guinness, Flour Mills, Dangote, MTN, Airtel, Flutterwave, Paystack, Interswitch, Andela.
- **Energy, construction and logistics:** Shell, TotalEnergies, Seplat, Julius Berger, APM Terminals.

Most of these run a structured programme with a test, an assessment centre and a training school. Applications cluster in one or two windows a year, so a careers platform must know the calendar, not just the CV.

**Soft skills are the stated gap.** In the 2026 Proten International survey of Nigerian professionals, graduates, employers and academics:

- 40.1% of employers rated graduates well prepared for work. 59.9% rated them somewhat, poorly or not prepared.
- The top gaps employers observe are teamwork and communication (26.5%) and technical proficiency (24.1%).
- 44.8% of respondents said communication and interpersonal skills are the competencies they use most at work.
- 57.1% said tertiary institutions do not prepare students for the workforce.
- 88.8% said industry exposure is very or extremely important.

The survey does not state its sample size in the published report, so treat the exact percentages as directional.

**What this means for a careers platform:** do not build a CV factory. Build a system that gets students into contact with employers and into real work, and that records the contact.

### B3. What a university careers platform tracks

| Area | Records | Cadence |
| --- | --- | --- |
| Profile | CV versions, review date, portfolio, LinkedIn, preferred sectors | Per review |
| Coaching | Guidance sessions, mock interviews, scores, feedback themes | Per session |
| Exposure | Career fairs, employer talks, site visits, alumni panels | Per event |
| Placement | SIWES, internship, part-time work, duration, supervisor rating | Per placement |
| Applications | Employer, role, date, stage, outcome | Per application |
| Offers | Offer date, role, sector, salary band (restricted) | Per offer |
| Transition | NYSC status, state of service, PPA | Once, then updates |
| Outcomes | Employment or study at 6 and 12 months after NYSC | Two waves |

The last row is the one most Nigerian universities skip. Without it, the university can report activity but not results.

**Nigerian specifics to build in:**
- SIWES is run by the Industrial Training Fund. It is a skills training programme for students of universities, polytechnics and colleges of education. Duration varies by programme: six months is common, some faculties run a full academic session, and some use an eight to ten week work experience window. The platform should record the approved duration per programme, not a single number. [ITF SIWES; ATBU SIWES guidelines]
- NYSC is compulsory for Nigerian graduates under 30 at the time of graduation. A graduate above 30 receives a certificate of exemption. Employers ask for the discharge or exemption certificate before they confirm a start date. The platform needs a simple status field: not yet mobilised, mobilised, serving, discharged, exempted. [NYSC; Wikipedia]
- Mobilisation briefing happens in the first semester of final year. That is the natural moment to trigger the outcome-tracking consent.

### B4. An Employability Index for one student

The index must be built only from data the touchpoints already hold. It must be explainable in one sentence per dimension. It must never label a student.

#### The six dimensions

| # | Dimension | Weight | Inputs | Scoring |
| --- | --- | --- | --- | --- |
| 1 | Academic eligibility | 20% | CGPA band from SIS | Below 1.50 = 0; 1.50 to 2.39 = 25; 2.40 to 3.49 = 55; 3.50 to 4.49 = 85; 4.50 to 5.00 = 100 |
| 2 | Work experience | 25% | SIWES or internship months, work-study, part-time, volunteering with responsibility, relevance to programme | Placement up to 60 (full 6 months = 60); work-study or part-time up to 20; volunteering up to 10; relevance bonus 10. Cap 100 |
| 3 | Career skills practice | 20% | CV reviewed in last 6 months, mock interview, career guidance session, portfolio review, repeat mock interview | CV 30; mock 25; guidance 20; portfolio 15; repeat mock 10 |
| 4 | Employer contact | 15% | Fairs attended, employer talks, applications, interviews | Fair 30; talks 10 each up to 30; applications 5 each up to 25; interviews 5 each up to 15. Cap 100 |
| 5 | Professional and community behaviour | 10% | Club leadership, active membership, community service hours, sport, mentor meetings | Leadership 40; membership 20; service 5 per 20 hours up to 25; sport 15; mentor meetings 20. Cap 100 |
| 6 | Outcome momentum | 10% | Offer, final-stage interview, recent applications, placement secured | Offer 100; final stage 70; applied in last 30 days 50; placement secured 40; none 0 |

#### The formula

```
Index = 0.20 x Academic + 0.25 x Work + 0.20 x Skills + 0.15 x Contact + 0.10 x Behaviour + 0.10 x Momentum
```

Each dimension scores 0 to 100. The result is 0 to 100.

**Worked example.** A final-year student with a 3.7 CGPA, a six-month SIWES placement, a reviewed CV, one mock interview, two employer talks, no applications yet, a club role, 40 service hours and regular mentor meetings:

- Academic 85 x 0.20 = 17.0 (CGPA 3.7)
- Work 70 x 0.25 = 17.5 (six-month SIWES 60, relevance 10)
- Skills 55 x 0.20 = 11.0 (CV 30, mock 25)
- Contact 20 x 0.15 = 3.0 (two employer talks)
- Behaviour 90 x 0.10 = 9.0 (leadership 40, membership 20, service 10, mentor 20)
- Momentum 40 x 0.10 = 4.0 (placement secured)
- **Total 61.5 (shown as 62)**

The officer reads: "Strong on study and experience. Weak on employer contact. Next action: apply to three graduate programmes this month."

#### Rules that keep it honest

1. **Never call a student unemployable.** Use four neutral bands: Starting out (0 to 24), Building (25 to 49), Nearly ready (50 to 74), Strong (75 to 100). Each band shows "what moves this up", never a verdict.
2. **Never show a zero for missing data.** If a dimension has no data, show "not enough information yet" and compute a range. A first-year student has no placement, and that is normal.
3. **Show the parts, not only the total.** A single number invites ranking. Six bars invite a conversation.
4. **Show it to the student and the careers team.** Never show a per-student index to the Vice-Chancellor's office. That office gets aggregates.
5. **Keep academic eligibility separate from the rest.** A student below 2:1 needs an academic intervention, not a CV clinic. The split makes that obvious.

### B5. What the Vice-Chancellor's office wants

Eight numbers, all from the same data:

1. **Share of final-year students with a completed SIWES or internship.** The single best predictor the university controls.
2. **Share of final-year students at or above 2:1.** The size of the employer-eligible pool.
3. **Employer engagement count.** Unique employers that visited, recruited or hosted a student this session.
4. **Applications and interviews per final-year student.** Activity, not just intention.
5. **Share of final-year students with an offer before graduation.**
6. **Employment or further study rate at 6 months after NYSC.**
7. **Employment or further study rate at 12 months after NYSC.**
8. **Median months from graduation to first offer,** split by school.

Two optional numbers, only if the data is clean: median starting salary band, and the share of graduates in work that uses their degree. Both are sensitive and should be reported as bands, never as individual records.

### Sources for section B

- CareerEDGE, Dacre Pool and Sewell (2007): https://knowledge.lancashire.ac.uk/id/eprint/16193/1/16193_Dacre%20Pool%20Employability%20and%20the%20importance%20of%20EI%20(final).pdf
- CareerEDGE summary: https://www.researchgate.net/publication/236033421
- USEM, Yorke and Knight: https://www.qualityresearchinternational.com/esecttools/esectpubs/yorkeknightembedding.pdf
- USEM summary: https://www.researchgate.net/publication/42788723
- HESA Graduate Outcomes (15 months): https://www.hesa.ac.uk/collection/c23072/introduction
- HESA releases: https://www.hesa.ac.uk/data-and-analysis/graduates/releases
- Graduate Outcomes survey: https://www.graduateoutcomes.ac.uk/
- KPMG Nigeria graduate programme: https://apps.ng.kpmg.com/careers/recruitment/gt-program.html
- Nigerian graduate trainee list: https://tpi.com.ng/graduate-trainee-programmes/
- Proten International skills gap survey (2026): https://protenintl.com/wp-content/uploads/2026/03/Bridging-the-Skills-Gap-Between-Education-and-Industry-Needs-in-Nigeria.pdf
- ITF SIWES: https://siwes.itf.gov.ng/Identity/LandingPage/siwes
- SIWES duration guidelines: https://it.atbu.edu.ng/public/itdocuments/SIWES_GUIDELINES_2026.pdf
- NYSC eligibility: https://en.wikipedia.org/wiki/National_Youth_Service_Corps
- NYSC mobilisation: https://www.nysc.gov.ng/corpmob.html

---

## C. Early intervention

### C1. Which signs matter most

At a Nigerian private university the order is different. Fees are not a background worry. They are the mechanism that removes a student from class. After fees come bereavement, depression, attendance, low CGPA, substance use, travel and isolation.

| Sign | Why it matters here | First touchpoint | Corroborating touchpoints |
| --- | --- | --- | --- |
| Fees default | PAU can bar a student from class and library for missing the fee plan, and unpaid fees block exams. The student may not tell anyone. | Bursary ledger through Student Affairs | SIS (attendance gap), Work-Study (asking for more hours), Counselling (financial concern code) |
| Family bereavement | A death removes the sponsor, the income and sometimes the student's home at once. | Counselling or Chaplaincy | Student Affairs (leave request), SIS (absence), Residence (sudden vacancy) |
| Depression | Common, stigmatised, and often presented as a physical complaint. | Medical Centre | Counselling, pulse survey, Residence welfare check, SIS (drop in CA scores) |
| Substance use | PAU runs random drug tests, and a failed test can lead to expulsion. Results are kept separate from the student record. | Medical Centre or Student Affairs | Residence incidents, conduct cases, SIS attendance |
| Travel and insecurity | Commuters travel the Lekki-Epe corridor daily. A bad week on the road shows up as absence, not as a request. | SIS attendance pattern | Residence (commuter flag), Student Affairs (security report) |
| Attendance below threshold | Hard rule: no exam. The data is unambiguous. | SIS | Mentoring, Clubs, Sports (engagement collapse) |
| Low CGPA | Hard cliff at 1.5, probation then withdrawal. | SIS | Mentoring, Counselling, academic support |
| Isolation in hostel | A student who withdraws from every group is invisible until results arrive. | Residence Life | Clubs, Sports, Mentoring, Chaplaincy attendance |

### C2. How to read the signals together

Single signals produce noise. Pairs produce cases.

- **Fees plus attendance.** A student who misses class and has a fee flag is not lazy. The class was probably closed to them.
- **Clinic plus counselling.** Three clinic visits for one complaint with no counselling engagement is the classic somatic presentation.
- **Clubs plus residence.** A student who stops every club and stops answering welfare checks is the highest-risk pattern in the data.

### C3. What the system should do

1. **Raise a concern, not a diagnosis.** Every unit raises a concern with a code. No unit writes a narrative about another unit's domain.
2. **Show the smallest useful fact.** An officer needs "3 clinic visits in 21 days", not "malaria, then typhoid, then stress".
3. **Give every critical signal a 48-hour owner.** The code already sets two days for critical. Keep it.
4. **Record the outcome, not only the action.** "Referred to counselling" is not an outcome. "Attended first session" is.

### C4. Nigerian sensitivities to respect

- **Stigma.** A counselling appointment must not appear on any screen a lecturer can see. Students talk. One exposure costs a year of trust.
- **Family and sponsor.** The person who pays is often not the parent. Contact records must not assume a surname match.
- **Religion.** PAU is a Catholic-founded university with an Opus Dei chaplaincy, and it serves students of all faiths. Never infer religion from chaplaincy attendance.
- **Ethnicity.** Ethnic origin is sensitive personal data. The demo data carries it for realism. Production should not store it.

### Sources for section C

- PAU Handbook 2024/2025, fees, attendance, probation, drug testing: https://raw.githubusercontent.com/Pan-AtlanticUniversity/student-affairs-site/HEAD/UI/src/assets/docs/Student%20Handbook%202024_2025.pdf
- NDPA 2023, sensitive personal data: https://techmeetslaw.org/laws/data-protection-act-2023/section-65-ndpa/
- NDPA 2023, processing limits: https://techmeetslaw.org/laws/data-protection-act-2023/section-30-ndpa/
- Depression prevalence studies: https://doi.org/10.1007/s44192-026-00580-8, https://doi.org/10.1371/journal.pone.0336195, https://doi.org/10.1007/s44192-026-00496-3
- Mental health treatment gap in Nigeria: https://doi.org/10.1136/bmjph-2025-004627

---

## D. Ten ideas we may have missed

1. **Exam eligibility simulator.** Show each student, per course, how many more classes they can miss before they lose the exam. It turns a rule into a countdown. It is the single most useful screen for a Nigerian undergraduate.

2. **Fee plan tracker with a hardship workflow.** Show the instalment dates, the balance and the consequence in plain words, then offer a "talk to the bursary" button before the class door closes. Most fee cases are a conversation that happens too late.

3. **Registration gate board.** A live list of students who have not registered, split by "no mentor sign-off", "no fees", "no course approval". Each reason has a different owner. Week three is the deadline that decides the semester.

4. **Carryover watchlist.** A student repeating a course is at risk of losing the year, not just the course. Track the same course code across semesters and escalate on the second attempt.

5. **Bereavement and family emergency protocol.** One record, one grace period, one owner. It covers absence, assessment deferral, fee extension and counselling in a single flow, so the student tells the story once.

6. **Commuter and travel check-in.** A weekly one-tap "I got home" for students who commute, with an automatic alert after a missed check-in on a bad security week. It is cheap, and it is the only way to see the Lekki-Epe corridor risk.

7. **Content-free wellbeing pulse.** Three questions, every two weeks, in the student portal. "I feel I belong", "I can cope with my work", "I have someone to talk to". It gives the Director a trend without a single confidential note.

8. **SIWES placement marketplace with ITF paperwork.** Employers post slots, students apply, the coordinator signs off, and the ITF forms are generated from the same record. Placement is the strongest employability input, and the paperwork is the reason students give up.

9. **Closed-loop feedback.** Every survey answer gets a "you said, we did" reply within the term. Nigerian students answer surveys when they see change. This also raises the pulse response rate.

10. **Alumni bridge for the NYSC year.** A light handover from final year to the alumni office, with a mentor and one check-in at 6 months and 12 months. This is how the university gets outcome data without a national survey.

---

## E. Demo data

The file `docs/research/stub-data.json` holds one object with all twelve requested keys.

Notes on how to use it:

- **Names and ethnicity are synthetic.** They are realistic combinations, not real people. Ethnic origin is sensitive personal data under NDPA 2023, so production should not store the field. It exists here to make the demo feel Nigerian.
- **Clubs carry a `verified` flag.** Only three names are verified against a PAU source: Community Service Project (CSP), Art Club, and the PAU chapter of the Nigerian Economics Students Association. The rest are realistic but unverified.
- **Hostels carry a `verified` flag and a `type`.** Cooperative Hall is named in the PAU handbook. Faith Hall, Queen Mary Hall, Amethyst House, Cedar House and Trezadel describe themselves as student housing for PAU. Two further names are plausible and marked unverified.
- **Community projects carry a `verified` flag.** The three YSMA-linked partners are real: RACO orphanage in Ibeju-Lekki, Iwerekun Community High School in Lakowe, and Idata Ilagbo Community Senior High School.
- **Clinic reasons are count-only categories.** No notes, no identifiers.
- **Sports and events use the verified PAU list** where possible: football, basketball, tennis, volleyball, table tennis, the Coupe De Escriva, Inter-Hostel Games and the PAU Marathon.

### Sources for section E

- PAU Handbook 2024/2025 (Cooperative Hall, clubs, community service sanctions): https://raw.githubusercontent.com/Pan-AtlanticUniversity/student-affairs-site/HEAD/UI/src/assets/docs/Student%20Handbook%202024_2025.pdf
- PAU Student Governance Framework (club approval rules): https://pau.edu.ng/pau-uploads/Student%20Governance%20Framework%20-%200.3.1.1.pdf
- PAU sports: https://github.com/Pan-AtlanticUniversity/student-affairs-site/blob/HEAD/UI/src/components/sports/index.tsx
- PAU clubs (verified names): https://github.com/Pan-AtlanticUniversity/student-affairs-site/blob/HEAD/UI/src/components/club/cover.ts and https://nesapau.wordpress.com/
- YSMA community partners: https://ysma.pau.edu.ng/programme/ysma-hosts-the-rural-area-for-christ-outreach-orphanage-raco-ibeju-lekki/
- Faith Hall: https://www.faithhostel.com/
- Queen Mary Hall: https://queenmaryhall.com/
- Amethyst House: https://studentaccommod8.com/location/amethyst-house/
- Cedar House: https://studentaccommod8.com/location/cedar-house/
- Trezadel: https://trezadel.com/
- Graduate employers: https://tpi.com.ng/graduate-trainee-programmes/

---

## What could not be verified

1. **PAU's current tuition figure.** The 2024/2025 handbook gives the acceptance fee (₦250,000), the payment rules and the sanctions, but not the tuition amount. The public site sits behind a bot check. Treat any tuition number as unverified.
2. **NUC's primary text for the 75% rule.** The NUC benchmark documents I could download set a minimum CGPA of 1.5 but do not contain the 75% attendance clause. The 75% figure is well attested in Nigerian university practice and in academic papers, but I did not find the NUC circular itself.
3. **PAU's official degree classification table.** The handbook gives the grade points and the CGPA formula, not the class boundaries. The 4.50 / 3.50 / 2.40 / 1.50 bands come from secondary sources and should be confirmed with the Registry.
4. **A full list of approved PAU clubs.** The student affairs site reads clubs from a private API. Only three club names could be verified from public code and pages.
5. **PAU hall names beyond Cooperative Hall.** Several private hostels near campus describe themselves as PAU student housing, but I could not find an official list of university halls.
6. **A graduate-specific unemployment rate for Nigeria.** The NBS publishes quarterly labour force statistics, but I did not verify a graduate-only figure, and the widely quoted youth rate comes from secondary commentary. No number is used in this report.
7. **The Proten survey sample size.** The published report gives percentages but not the number of respondents.
8. **Current PAU counselling and medical staffing levels.** Not published.
