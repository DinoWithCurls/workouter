## hero-card.tsx
1. Can we break this file into smaller components?
2. Let's see if we can utilise the real estate on the screen in a better way. I am okay with spacing and the card looks generally nice, but I need ideas on how to ensure the card more useful while not being cluttered. We might have to move some stuff here and there. 

## exercise-sheet.tsx
1. The height changing is causing the bug I have been trying to fix. It's not the scrollview's fault nor does it get fixed by the attempt. Add logs to understand. 

## error-boundary.tsx
1. Maybe a bit more general text, not like this: Your log is safe — everything you&apos;d already tapped in was saved. This is the screen failing to draw, not the data.

## dialog.tsx
1. Maybe could be simpler?

## general
1. What was the goal behind Haptics? I enabled the on-device haptics. Do I need to explicitly set that up in the app? 
2. Instead of making this app device-specific, can we try to make it responsive? I can see a lot of hard-coded numbers here and there. 
3. a11y is good, but we have a bunch of buttons like View on YT, rung image, that might not scale well. 
4. Why do we need hitSlop in Pressable
5. The slide progress bar color for non-active looks bad in the Court theme. 
6. Instead of using a standard bottom sheet library, why did we decide to build this ourselves? gorhom's one provides a textinput component for bottom sheet as well. Maybe that could fix our bug. 
7. Let's think of some other animations. I don't need the sheet to bounce on the screen. 
8. Let's also see if we can reduce the animation times, as opening a card seems a bit slow. Not the card animation, but the time b/w clicking on an item and the card animation triggering can be decreased. The app is not that functional to feel this heavy. 
9. Let's also discuss if we need to use some other library for state management, or we can make the app follow the standards. 
10. I would prefer a standard way of testing all the components.
11. We are going to do the AI connection soon, so I need you to help me learn how to do that, while also planning on how to offload some items from the app to this new server. 
12. You said in @decisions that we cannot move from expo router as we could lose native tabs, but react navigation does provide a native bottom tabs navigator. 
13. I understand if you take what I am saying as an example, but reading the docs feels very specific. If something was removed or fixed, it is okay to log it, but that text feels like something is still in todo phase. Let's clean the docs up. 
14. The connectivity "architectural fork" is not a fork that you need to focus on. If there's issue with mobile data, we can then think how to make the API the app work offline, instead of forcing the AI side to do something. The app already works fine offline. 
15. My goal was to make the app more agentic, but we will not do it as step 0. We can add stuff as we continue. Step 0 will always be the plan creator. I will not go to the gym and then ask for a plan, atleast for a few weeks. The plan will get created at home before I even step out. 