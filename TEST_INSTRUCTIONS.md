# Manual smoke checks

There is no automated test suite configured yet. Run the client build and backend syntax check before manual testing:

```powershell
npm run build --prefix client
node --check server\src\socket\socketHandler.js
node --check server\src\config\redis.js
```

The client lint script is not currently usable because the repository has no ESLint configuration.

## Random video chat

1. Start Redis, the backend, and the client. Configure Supabase and use localhost or HTTPS.
2. Sign in as two different users in separate browser profiles.
3. Sign in as a user with no saved profile photo and open **Discover**. Confirm they are redirected to Profile and cannot enter discovery.
4. Take a photo with the camera and select **Use photo**. Confirm the photo is saved and Discover opens; verify the user cannot proceed until upload succeeds.
5. Open **Discover** in both users with saved photos. Confirm the camera does not activate before **Start video chat** is clicked.
6. Allow camera/microphone access. Confirm each local preview appears.
   - Confirm the main video area shows an animated searching indicator, your camera preview appears in the top-right inset, and Cancel/Mute/Camera controls overlay the video. Confirm the app navigation is hidden while searching and returns after **Cancel search**.
7. Start matching in only one browser. Confirm it waits and that **Cancel search** returns to idle and releases the preview.
8. Start matching in the second browser. Confirm both see the same potential match and a six-second decision timer.
9. Select **Match** in both browsers before the timer ends. Confirm they enter the same call immediately.
10. Repeat, selecting **Match** in only one browser. Confirm the call starts when the timer expires.
11. In a call where the users are not friends, open **Messages** from the call controls. Confirm chat appears beside the video, send messages in both directions, and verify each appears once.
12. Close and reopen call chat; confirm messages remain for the duration of the call. End the call and confirm these messages are not saved to the regular Messages screen.
13. During a connected call, press **Skip** once and confirm it changes to a checkmark and **Confirm skip** without ending the call. Wait five seconds and confirm it resets to **Skip**. Press it again, then confirm both participants return to Discover and automatically continue searching. Confirm they cannot match each other again during the 3/10-minute skip cooldown.
14. Repeat, selecting **Skip** in either browser during the proposal. Confirm both return to searching and are not immediately paired with each other again.
15. During a proposal, use **Cancel search** in one browser. Confirm that user exits and the other returns to searching.
16. Skip with only the pair online and confirm the pair cooldown is 3 minutes; repeat with another user online and confirm it is 10 minutes. Check both skip directions and confirm the cooldown survives a reconnect.
17. Confirm microphone and camera controls are grouped together. Mute, disable video, and re-enable each; verify the other participant sees the matching **Muted** and **Camera off** icon labels appear and clear immediately.
18. Open **Effects** during a call. Try all 15 looks and adjust brightness, contrast, and saturation; confirm the other participant sees the changes.
19. Try all four virtual backgrounds and upload a local image no larger than 8 MB. Confirm the replacement appears to both participants, the original background restores cleanly, and the uploaded image is not sent to storage.
20. Press browser back. Cancel the warning and confirm the call continues; press back again and confirm leaving ends the call in both browsers.
21. In a new call, select **Add friend** in one browser. Confirm the other participant sees an **Accept/Reject** popup. Reject and confirm the sender sees **Request declined** and no friendship is created; send again, accept, and confirm both see **Already friends**.
22. Match the same pair again. Confirm existing friends remain eligible, the call shows **Already friends**, and no **Add friend** action is offered.
23. Repeat with one user denying camera permission, an unavailable camera, a disconnected socket, and a user closing the tab.

## Direct messages

1. Try sending to an accepted friend. Confirm the message appears once for the sender and once for the online recipient.
2. Try sending to someone who is not an accepted friend using an authenticated socket. The server should reject it.
3. Confirm blank messages and messages longer than 2,000 characters are rejected.

## Known environmental constraint

The current WebRTC configuration has STUN but no TURN server. A failed call on a restrictive network does not prove that the matching/signaling flow is broken; configure TURN before production testing.

Virtual-background segmentation assets are copied from the installed MediaPipe package into the Vite public build during `predev` and `prebuild`; deployed clients load them from the same origin. Video segmentation and custom background compositing run in the browser; uploaded images are not sent to application storage.
