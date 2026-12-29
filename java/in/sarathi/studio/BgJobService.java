package in.sarathi.studio;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** JobScheduler entry point: hands the task to BgRunner and keeps the job alive until it reports back. */
public class BgJobService extends JobService {
    @Override
    public boolean onStartJob(final JobParameters params) {
        String name = params.getExtras() == null ? "" : params.getExtras().getString("name", "");
        String reason = params.getExtras() == null ? "job" : params.getExtras().getString("reason", "job");
        if (name == null || name.isEmpty()) return false;
        BgRunner.run(getApplicationContext(), name, reason, new BgRunner.Callback() {
            @Override
            public void done(boolean ok, String error) {
                jobFinished(params, false);
            }
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
