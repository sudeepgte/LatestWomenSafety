import { PrismaClient, type UserRole } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();
const demoPassword = process.env.DEMO_PASSWORD || "DemoPass123!";

function ist(day: Date, minute: number) {
  const shifted = new Date(day.getTime() + 330 * 60 * 1000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), 0, minute) - 330 * 60 * 1000);
}

async function ensureUser(input: { email: string; name: string; role: UserRole; status?: "ACTIVE" | "PENDING_VERIFICATION"; phone?: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing && !existing.isDemo) return existing;
  const passwordHash = await hash(demoPassword, 12);
  return prisma.user.upsert({
    where: { email: input.email },
    create: {
      email: input.email,
      name: input.name,
      role: input.role,
      status: input.status || "ACTIVE",
      passwordHash,
      emailVerified: true,
      phone: input.phone,
      isDemo: true,
    },
    update: {
      name: input.name,
      status: input.status || "ACTIVE",
      emailVerified: true,
      isDemo: true,
    },
  });
}

async function verify(userId: string, module: "DOCTORS" | "LAWYERS" | "FITNESS" | "GLOW_SPACE" | "MARTIAL_ARTS" | "EVENTS" | "ENTREPRENEURS" | "INVESTORS", status: "APPROVED" | "PENDING_REVIEW" | "REJECTED" | "CHANGES_REQUESTED" = "APPROVED") {
  return prisma.verificationRequest.upsert({
    where: { userId_module: { userId, module } },
    create: { userId, module, status, submittedAt: new Date(), reviewedAt: status === "APPROVED" ? new Date() : null },
    update: { status },
  });
}

async function main() {
  await prisma.platformSetting.upsert({ where: { key: "commission_bps" }, create: { key: "commission_bps", value: "1000" }, update: {} });
  await prisma.platformSetting.upsert({ where: { key: "cancel_window_hours" }, create: { key: "cancel_window_hours", value: "24" }, update: {} });
  await prisma.platformSetting.upsert({ where: { key: "unpaid_hold_minutes" }, create: { key: "unpaid_hold_minutes", value: "15" }, update: {} });

  const admin = await ensureUser({ email: "admin@demo.fightdfear.test", name: "Demo Admin", role: "ADMIN" });
  await ensureUser({ email: "superadmin@demo.fightdfear.test", name: "Demo Super Admin", role: "SUPER_ADMIN" });
  const member = await ensureUser({ email: "member@demo.fightdfear.test", name: "Demo Member Ananya", role: "MEMBER", phone: "919800000001" });
  await prisma.memberProfile.upsert({ where: { userId: member.id }, create: { userId: member.id, city: "Bengaluru" }, update: { city: "Bengaluru" } });

  const doctor = await ensureUser({ email: "doctor@demo.fightdfear.test", name: "Dr. Demo Meera Rao", role: "DOCTOR" });
  const pendingDoctor = await ensureUser({ email: "pending.doctor@demo.fightdfear.test", name: "Dr. Demo Pending", role: "DOCTOR", status: "PENDING_VERIFICATION" });
  const lawyer = await ensureUser({ email: "lawyer@demo.fightdfear.test", name: "Adv. Demo Lata Shah", role: "LAWYER" });
  const trainer = await ensureUser({ email: "trainer@demo.fightdfear.test", name: "Demo Trainer Asha", role: "FITNESS_TRAINER" });
  const salonOwner = await ensureUser({ email: "salon@demo.fightdfear.test", name: "Demo Salon Owner Riya", role: "SALON_OWNER" });
  const centreOwner = await ensureUser({ email: "centre@demo.fightdfear.test", name: "Demo Centre Lead Kavya", role: "MARTIAL_ARTS_CENTRE" });
  const host = await ensureUser({ email: "host@demo.fightdfear.test", name: "Demo Host Nisha", role: "EVENT_HOST" });
  const founder = await ensureUser({ email: "founder@demo.fightdfear.test", name: "Demo Founder Priya", role: "ENTREPRENEUR" });
  const investor = await ensureUser({ email: "investor@demo.fightdfear.test", name: "Demo Investor Sara", role: "INVESTOR" });

  await verify(doctor.id, "DOCTORS");
  await verify(pendingDoctor.id, "DOCTORS", "PENDING_REVIEW");
  await verify(lawyer.id, "LAWYERS");
  await verify(trainer.id, "FITNESS");
  await verify(salonOwner.id, "GLOW_SPACE");
  await verify(centreOwner.id, "MARTIAL_ARTS");
  await verify(host.id, "EVENTS");
  await verify(founder.id, "ENTREPRENEURS");
  await verify(investor.id, "INVESTORS");

  const doctorProfile = await prisma.doctorProfile.upsert({
    where: { userId: doctor.id },
    create: {
      userId: doctor.id, specialization: "Gynecology", qualifications: "MBBS, MD (demo)", registrationNumber: "DEMO-MCI-1001",
      experienceYears: 12, clinicName: "Demo Care Clinic", clinicAddress: "12 Demo Street", city: "Bengaluru",
      bio: "Demo profile for local development. Not a licensed practitioner.", feeInPersonMinor: 80000, feeOnlineMinor: 60000, modes: "BOTH", isDemo: true,
    },
    update: { isDemo: true },
  });
  await prisma.doctorProfile.upsert({
    where: { userId: pendingDoctor.id },
    create: {
      userId: pendingDoctor.id, specialization: "Dermatology", qualifications: "MBBS (demo)", registrationNumber: "DEMO-MCI-1002",
      experienceYears: 4, clinicName: "Pending Demo Clinic", clinicAddress: "8 Review Lane", city: "Hyderabad",
      bio: "Demo profile waiting for administrator review. Not a licensed practitioner.", feeInPersonMinor: 70000, feeOnlineMinor: 50000, modes: "ONLINE", isDemo: true,
    },
    update: {},
  });
  const extraDoctors = [
    ["doctor.02@demo.fightdfear.test", "Dr. Demo Anika Shah", "Cardiology", "Mumbai", "15", "BOTH", "APPROVED"],
    ["doctor.03@demo.fightdfear.test", "Dr. Demo Farah Khan", "Dermatology", "Delhi", "8", "ONLINE", "APPROVED"],
    ["doctor.04@demo.fightdfear.test", "Dr. Demo Leela Nair", "Pediatrics", "Kochi", "11", "IN_PERSON", "APPROVED"],
    ["doctor.05@demo.fightdfear.test", "Dr. Demo Sana Iyer", "Psychiatry", "Chennai", "14", "ONLINE", "APPROVED"],
    ["doctor.06@demo.fightdfear.test", "Dr. Demo Hina Das", "Psychology", "Pune", "6", "BOTH", "APPROVED"],
    ["doctor.07@demo.fightdfear.test", "Dr. Demo Rhea Menon", "Endocrinology", "Hyderabad", "10", "BOTH", "APPROVED"],
    ["doctor.08@demo.fightdfear.test", "Dr. Demo Tara Bose", "Dentistry", "Kolkata", "9", "IN_PERSON", "APPROVED"],
    ["doctor.09@demo.fightdfear.test", "Dr. Demo Nidhi Joshi", "Nutrition and Dietetics", "Jaipur", "7", "ONLINE", "APPROVED"],
    ["doctor.10@demo.fightdfear.test", "Dr. Demo Aisha Qureshi", "ENT", "Ahmedabad", "13", "BOTH", "APPROVED"],
    ["pending.doctor.2@demo.fightdfear.test", "Dr. Demo Pending Two", "General Medicine", "Lucknow", "3", "ONLINE", "PENDING_REVIEW"],
    ["pending.doctor.3@demo.fightdfear.test", "Dr. Demo Pending Three", "Orthopedics", "Indore", "5", "IN_PERSON", "PENDING_REVIEW"],
    ["rejected.doctor.1@demo.fightdfear.test", "Dr. Demo Rejected One", "Ophthalmology", "Nagpur", "4", "ONLINE", "REJECTED"],
    ["rejected.doctor.2@demo.fightdfear.test", "Dr. Demo Rejected Two", "Physiotherapy", "Surat", "2", "IN_PERSON", "REJECTED"],
    ["changes.doctor@demo.fightdfear.test", "Dr. Demo Changes", "Gynecology", "Mysuru", "6", "BOTH", "CHANGES_REQUESTED"],
  ] as const;
  for (const [email, name, specialization, city, years, modes, status] of extraDoctors) {
    const account = await ensureUser({ email, name, role: "DOCTOR", status: status === "APPROVED" ? "ACTIVE" : "PENDING_VERIFICATION" });
    await verify(account.id, "DOCTORS", status);
    const profile = await prisma.doctorProfile.upsert({
      where: { userId: account.id },
      create: {
        userId: account.id, specialization, qualifications: "MBBS (demo)", registrationNumber: `DEMO-${email.slice(0, 12)}`,
        experienceYears: Number(years), clinicName: "Demo Clinic", clinicAddress: "1 Demo Lane", city,
        bio: "Demo profile for local development. Not a licensed practitioner.", feeInPersonMinor: 75000, feeOnlineMinor: 55000, modes, isDemo: true,
      },
      update: { isDemo: true },
    });
    if (status === "APPROVED") {
      await prisma.availabilityRule.deleteMany({ where: { ownerId: account.id, resourceId: profile.id } });
      await prisma.availabilityRule.createMany({
        data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ ownerId: account.id, resourceId: profile.id, dayOfWeek, startMinute: 9 * 60, endMinute: 13 * 60, slotMinutes: 30 })),
      });
    }
  }
  const lawyerProfile = await prisma.lawyerProfile.upsert({
    where: { userId: lawyer.id },
    create: {
      userId: lawyer.id,
      practiceAreas: "Family law, workplace rights, Domestic Violence",
      barCouncilId: "MAH/2045/2017",
      qualifications: "BA LLB (Hons), LLM (Human Rights)",
      experienceYears: 9,
      officeAddress: "Suite 402, High Court Chambers, Fort",
      city: "Mumbai",
      bio: "Senior advocate specializing in family law, domestic violence protection orders, maintenance, and workplace harassment (POSH) advocacy for women.",
      feeMinor: 150000,
      feeOnlineMinor: 150000,
      feeInPersonMinor: 200000,
      modes: "BOTH",
      isDemo: true,
      professionalData: {
        personal: { firstName: "Priya", lastName: "Sharma", displayName: "Adv. Priya Sharma", phone: "919800000002", city: "Mumbai" },
        enrollment: { stateBarCouncil: "Bar Council of Maharashtra & Goa", enrollmentNumber: "MAH/2045/2017", enrollmentYear: 2017, aibeStatus: "CLEARED" },
        education: { qualificationsList: [{ degreeName: "BA LLB (Hons)", stream: "Civil & Family Law", university: "Government Law College", completionYear: 2017 }] },
        practice: { primary: "Family Law", additional: ["Domestic Violence & Protection", "Women Rights & Gender Justice"], bio: "Senior advocate specializing in women legal defense and matrimonial civil rights." },
        experience: { totalYears: 9, currentDesignation: "Principal Advocate", currentChambers: "Nyaya Chambers" },
        courts: { primaryCourts: ["High Court", "Family Court"], barAssociationMemberships: "Bombay Bar Association" },
        office: { name: "Nyaya Legal Chambers", address: "Suite 402, High Court Chambers, Fort", city: "Mumbai", pinCode: "400001" },
        consultation: { modes: "BOTH", feeOnline: "1500", feeInPerson: "2000" },
        declarations: { accurateInfo: true, ownershipOfCredentials: true, agreeToPartnerTerms: true },
      },
    },
    update: {
      isDemo: true,
      feeOnlineMinor: 150000,
      feeInPersonMinor: 200000,
    },
  });

  const extraLawyers = [
    ["lawyer.02@demo.fightdfear.test", "Adv. Ananya Roy", "Matrimonial Law & Divorce", "Delhi", "12", "BOTH", "APPROVED", "D/1092/2014", "1800", "2500"],
    ["lawyer.03@demo.fightdfear.test", "Adv. Meera Iyer", "Workplace Harassment (POSH)", "Bengaluru", "8", "ONLINE", "APPROVED", "KAR/883/2018", "1200", "1500"],
    ["lawyer.04@demo.fightdfear.test", "Adv. Sunita Patil", "Domestic Violence & Protection", "Pune", "10", "BOTH", "APPROVED", "MAH/3301/2016", "1400", "1800"],
    ["pending.lawyer.1@demo.fightdfear.test", "Adv. Kavita Deshmukh", "Family Law", "Mumbai", "5", "BOTH", "PENDING_REVIEW", "MAH/5012/2021", "1000", "1500"],
    ["changes.lawyer.1@demo.fightdfear.test", "Adv. Shalini Verma", "Criminal Law & Bail", "Nagpur", "6", "ONLINE", "CHANGES_REQUESTED", "MAH/4102/2020", "1200", "1200"],
  ] as const;

  for (const [email, name, practiceAreas, city, years, modes, status, barId, feeOn, feeIn] of extraLawyers) {
    const acc = await ensureUser({ email, name, role: "LAWYER", status: status === "APPROVED" ? "ACTIVE" : "PENDING_VERIFICATION" });
    await verify(acc.id, "LAWYERS", status);
    const lProf = await prisma.lawyerProfile.upsert({
      where: { userId: acc.id },
      create: {
        userId: acc.id,
        practiceAreas,
        barCouncilId: barId,
        qualifications: "LLB",
        experienceYears: Number(years),
        officeAddress: "Law Chambers Road",
        city,
        bio: `Advocate dedicated to women legal advocacy in ${city}. Practice focused on ${practiceAreas}.`,
        feeMinor: Number(feeOn) * 100,
        feeOnlineMinor: Number(feeOn) * 100,
        feeInPersonMinor: Number(feeIn) * 100,
        modes,
        isDemo: true,
        professionalData: {
          personal: { firstName: name.replace("Adv. ", "").split(" ")[0], lastName: name.replace("Adv. ", "").split(" ")[1] || "Lawyer", displayName: name, phone: "919800000020", city },
          enrollment: { stateBarCouncil: "Bar Council of Maharashtra & Goa", enrollmentNumber: barId, enrollmentYear: 2018 },
          education: { qualificationsList: [{ degreeName: "LLB", stream: "Law", university: "National Law University", completionYear: 2018 }] },
          practice: { primary: practiceAreas, additional: [], bio: `Advocate dedicated to women legal advocacy in ${city}.` },
          experience: { totalYears: Number(years) },
          office: { name: "Advocate Chambers", address: "Chamber Road", city, pinCode: "400001" },
          consultation: { modes, feeOnline: feeOn, feeInPerson: feeIn },
          declarations: { accurateInfo: true, ownershipOfCredentials: true, agreeToPartnerTerms: true },
        },
      },
      update: { isDemo: true, feeOnlineMinor: Number(feeOn) * 100, feeInPersonMinor: Number(feeIn) * 100 },
    });
    if (status === "APPROVED") {
      await prisma.availabilityRule.deleteMany({ where: { ownerId: acc.id, resourceId: lProf.id } });
      await prisma.availabilityRule.createMany({
        data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ ownerId: acc.id, resourceId: lProf.id, dayOfWeek, startMinute: 10 * 60, endMinute: 17 * 60, slotMinutes: 45 })),
      });
    }
  }
  const trainerProfile = await prisma.fitnessTrainerProfile.upsert({
    where: { userId: trainer.id },
    create: {
      userId: trainer.id, specializations: "Strength, prenatal fitness", certifications: "Demo certificate", experienceYears: 7,
      city: "Pune", bio: "Demo trainer profile. Not a certified coach.", sessionFeeMinor: 90000, modes: "BOTH", isDemo: true,
    },
    update: { isDemo: true },
  });

  for (const [ownerId, resourceId, slot] of [[doctor.id, doctorProfile.id, 30], [lawyer.id, lawyerProfile.id, 45], [trainer.id, trainerProfile.id, 60]] as const) {
    await prisma.availabilityRule.deleteMany({ where: { ownerId, resourceId } });
    await prisma.availabilityRule.createMany({
      data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ ownerId, resourceId, dayOfWeek, startMinute: 9 * 60, endMinute: 17 * 60, slotMinutes: slot })),
    });
  }

  const salon = await prisma.salon.upsert({
    where: { ownerId: salonOwner.id },
    create: {
      ownerId: salonOwner.id, name: "Demo Glow Studio", description: "Demo salon for local development. Not a real business.",
      address: "21 Demo Lane", city: "Bengaluru", phone: "919800000010", hygieneNotes: "Demo hygiene note for the seed salon.",
      hours: [1, 2, 3, 4, 5, 6].map((day) => ({ day, open: 10 * 60, close: 19 * 60 })), isDemo: true,
    },
    update: { isDemo: true },
  });
  const stylist = await prisma.stylist.upsert({
    where: { id: "demo-stylist" },
    create: { id: "demo-stylist", salonId: salon.id, name: "Demo Stylist Isha", specialization: "Hair", experienceYears: 5, bio: "Demo stylist.", phone: "919800000011" },
    update: { salonId: salon.id },
  });
  await prisma.salonService.upsert({
    where: { id: "demo-service" },
    create: { id: "demo-service", salonId: salon.id, stylistId: stylist.id, name: "Demo haircut", category: "Hair", description: "Demo service.", durationMin: 45, bufferMin: 15, priceMinor: 120000 },
    update: {},
  });
  await prisma.salonOffer.upsert({
    where: { id: "demo-offer" },
    create: { id: "demo-offer", salonId: salon.id, title: "Demo weekday offer", percentOff: 10 },
    update: {},
  });

  const centre = await prisma.martialCentre.upsert({
    where: { ownerId: centreOwner.id },
    create: {
      ownerId: centreOwner.id, name: "Demo Self-Defense Centre", philosophy: "Demo centre focused on confidence.", methodology: "Demo structured classes.",
      address: "5 Demo Dojo Road", city: "Chennai", facilities: "Matted hall", bio: "Demo centre. Not a licensed academy.", isDemo: true,
    },
    update: { isDemo: true },
  });
  const program = await prisma.martialProgram.upsert({
    where: { id: "demo-program" },
    create: { id: "demo-program", centreId: centre.id, discipline: "Self-defense", title: "Demo beginner batch", description: "Eight-week demo program.", feeMinor: 400000, mode: "IN_PERSON", durationWeeks: 8 },
    update: {},
  });
  await prisma.batch.upsert({
    where: { id: "demo-batch" },
    create: { id: "demo-batch", programId: program.id, name: "Evening A", days: "Mon, Wed", startMinute: 18 * 60, endMinute: 19 * 60, capacity: 20 },
    update: {},
  });
  await prisma.instructor.upsert({
    where: { id: "demo-instructor" },
    create: { id: "demo-instructor", centreId: centre.id, name: "Demo Instructor Neel", credentials: "Demo credential", bio: "Demo instructor." },
    update: {},
  });

  const hostProfile = await prisma.eventHostProfile.upsert({
    where: { userId: host.id },
    create: { userId: host.id, organization: "Demo Circle", city: "Bengaluru", bio: "Demo host organization.", isDemo: true },
    update: { isDemo: true },
  });
  const starts = ist(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), 11 * 60);
  const event = await prisma.event.upsert({
    where: { id: "demo-event" },
    create: {
      id: "demo-event", hostId: hostProfile.id, title: "Demo confidence workshop", category: "Empowerment",
      description: "A fictional demo event used only in development.", organizerName: "Demo Circle",
      startsAt: starts, endsAt: new Date(starts.getTime() + 2 * 60 * 60 * 1000), mode: "IN_PERSON", venue: "Demo Hall, Bengaluru",
      registrationDeadline: new Date(starts.getTime() - 24 * 60 * 60 * 1000), cancellationPolicy: "Cancel up to 24 hours before the start.",
      status: "PUBLISHED", isDemo: true,
    },
    update: { status: "PUBLISHED" },
  });
  await prisma.ticketType.upsert({
    where: { id: "demo-ticket" },
    create: { id: "demo-ticket", eventId: event.id, name: "General", priceMinor: 0, capacity: 100 },
    update: {},
  });

  const founderProfile = await prisma.entrepreneurProfile.upsert({
    where: { userId: founder.id },
    create: { userId: founder.id, bio: "Demo founder.", businessName: "Demo Studio Co", category: "Wellness", stage: "EARLY", description: "Fictional demo business.", isDemo: true },
    update: { isDemo: true },
  });
  await prisma.proposal.upsert({
    where: { id: "demo-proposal" },
    create: {
      id: "demo-proposal", entrepreneurId: founderProfile.id, title: "Demo community wellness studios",
      summary: "A fictional proposal for local development.", problem: "Demo problem statement.", solution: "Demo solution.",
      targetMarket: "Urban women", businessModel: "Service fees", revenueModel: "Subscriptions", stage: "EARLY", fundingMinor: 250000000,
      useOfFunds: "Demo use of funds.", projections: "Demo projections, not a forecast.", team: "Demo founder.", visibility: "PUBLIC", status: "PUBLISHED", isDemo: true,
    },
    update: { status: "PUBLISHED" },
  });
  await prisma.investorProfile.upsert({
    where: { userId: investor.id },
    create: { userId: investor.id, background: "Demo operator.", industries: "Wellness, education", minMinor: 10000000, maxMinor: 500000000, bio: "Demo investor. Not a regulated advisor.", isDemo: true },
    update: { isDemo: true },
  });

  const past = ist(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), 10 * 60);
  const booking = await prisma.booking.upsert({
    where: { idempotencyKey: "demo-completed-appointment" },
    create: {
      module: "DOCTORS", memberId: member.id, providerId: doctor.id, resourceType: "DOCTOR", resourceId: doctorProfile.id,
      startsAt: past, endsAt: new Date(past.getTime() + 30 * 60 * 1000), status: "COMPLETED", amountMinor: 60000, mode: "ONLINE",
      idempotencyKey: "demo-completed-appointment",
    },
    update: { status: "COMPLETED" },
  });
  await prisma.review.upsert({
    where: { bookingId: booking.id },
    create: { bookingId: booking.id, module: "DOCTORS", authorId: member.id, subjectUserId: doctor.id, rating: 5, comment: "Demo review for local development.", isDemo: true },
    update: {},
  });
  await prisma.testimonial.upsert({
    where: { id: "demo-testimonial" },
    create: { id: "demo-testimonial", name: "Demo Member", role: "Member", quote: "This is a labelled demo testimonial, not a customer quotation.", isDemo: true },
    update: {},
  });
  await prisma.notification.upsert({
    where: { id: "demo-notification" },
    create: { id: "demo-notification", userId: member.id, type: "GENERAL", title: "Welcome", body: "Your demo account is ready.", href: "/dashboard" },
    update: {},
  });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "SEED_DEMO", resourceType: "Platform", reason: "Idempotent development seed" } }).catch(() => undefined);

  console.log("Demo seed completed. Password for demo accounts:", demoPassword);
}

main().then(() => prisma.$disconnect()).catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
