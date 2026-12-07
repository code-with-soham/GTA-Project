# Pedestrians and traffic

Pedestrians follow seeded sidewalk routes with idle pauses and a near-player reaction. The traffic registry supplies thirteen original road vehicle classes. Occupied vehicles accelerate along road lanes, slow for queued traffic and stop at a timed intersection. A driver whose vehicle is taken leaves on foot and reports the event. Driver actors retire after eight seconds.

The active vehicle has a dynamic Rapier body. Nearby traffic has collision bodies within 65 m. Farther vehicles retain position, condition and occupancy with a lightweight lane simulation. Traffic models are culled by distance and moving commuters outside the visible area can relocate to another road. Unoccupied vehicles stay where the player left them. The fleet and displaced vehicles are saved with the slot.

An impact or nearby attack can send pedestrians running. A defeated pedestrian leaves hit detection and recycles outside the local area. The response pool has up to six officers. They advance in clear space, lose sight behind buildings, and search before reducing the wanted level. A police car follows on the north–south street grid from two stars onward. The simulation uses simple line-of-sight movement. More complex route planning, helicopter response, gangs and persistent daily schedules are future work.
