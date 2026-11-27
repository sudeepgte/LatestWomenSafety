# Telemedicine integration status

There is no video provider in this repository. Online appointments store a message link, not a meeting URL.

Doctor and member consultations open `/messages` for the other participant. The consultations page states that visits are not recorded and that a video room is not connected.

A real video integration would need a provider account, server-side room creation tied to the appointment, participant authorization, and a join window. None of that was added, and no fake meeting link was created.

This deployment is not ready for clinical telemedicine.
