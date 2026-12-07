# Local simulation

The foundation uses meters and seconds, with Y up. The forward axis is negative Z. Rapier owns ground contacts, collision queries and building colliders. Gameplay advances at 60 simulation steps per second. The presentation loop interpolates positions between steps.

## Walking

A kinematic capsule and Rapier's move-and-slide controller resolve the desired displacement each step. The controller provides ground detection, stair negotiation and slope limits. Keyboard input is camera relative. Gravity, acceleration, braking and stamina run during simulation. The camera shortens its follow distance when the view crosses a building.

## Driving

The active road vehicle uses a dynamic rigid body with constrained pitch and roll. Throttle, rolling drag, braking, reverse, steering and lateral grip act on the body at the physics rate. The simplified tire model targets responsive keyboard driving on level streets. Class profiles tune maximum speed, acceleration, steering and collider size. Abrupt speed loss at physical impacts reduces vehicle condition. A disabled engine loses propulsion. Bikes bank visually while steering.

Entry requires proximity. Exiting requires a low speed and a free spot next to the car. Both save restoration and vehicle transitions synchronize the player and car transforms before another step.

## Collision ownership

The streaming world supplies building footprints. Physics keeps fixed colliders near the active player and retires them when a footprint leaves the simulation area. Nearby traffic uses kinematic bodies. Contact pairs identify the other vehicle when damage is applied. The engine releases Rapier, render and input resources on teardown.
A fixed Rapier half-space supports the entire district and parked cars after the player walks away. The world edge returns the player to land. Swimming, interior stairs and sloped terrain need dedicated playable content.

Living pedestrians within 65 m get a kinematic Rapier capsule. The walking controller and vehicle-exit queries see those capsules. Combat obstruction queries skip them and test the actor hit volumes. Vehicle sweeps track continuous contact per vehicle. The game applies damage, a bounded speed reduction and nearby reactions. Solver impulses between cars and pedestrian capsules are disabled to keep a kinematic actor from launching the car. Defeat, distance and restore retire the corresponding capsule.
