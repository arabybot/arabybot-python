package com.arabyhost.gradle;

import org.gradle.api.Plugin;
import org.gradle.api.Project;
import org.gradle.api.tasks.TaskProvider;
import org.gradle.api.tasks.bundling.Compression;
import org.gradle.api.tasks.bundling.Tar;
import org.gradle.util.GradleVersion;

/** Adds the block {@code cpanel}, one deploy task for each deployment in it, and {@code deployToCpanel} for all of them. */
public abstract class CpanelDeployPlugin implements Plugin<Project> {

    private static final String GROUP = "publishing";

    @Override
    public void apply(Project project) {
        CpanelExtension cpanel = project.getExtensions().create("cpanel", CpanelExtension.class,
                project.container(Deployment.class, name -> project.getObjects().newInstance(Deployment.class, name, project.copySpec())));
        cpanel.getToken().convention(project.getProviders().environmentVariable("CPANEL_TOKEN")
                .orElse(project.getProviders().gradleProperty("cpanelToken")));

        TaskProvider<?> all = project.getTasks().register("deployToCpanel", task -> {
            task.setGroup(GROUP);
            task.setDescription("Publishes every deployment on the cPanel hosting account.");
        });

        cpanel.getDeployments().all(deployment -> {
            String name = Character.toUpperCase(deployment.getName().charAt(0)) + deployment.getName().substring(1);
            deployment.getTarget().convention("public_html");

            TaskProvider<Tar> archive = project.getTasks().register("pack" + name + "ForCpanel", Tar.class, tar -> {
                tar.setDescription("Packs the files of the deployment " + deployment.getName() + ".");
                tar.setCompression(Compression.GZIP);
                tar.getArchiveFileName().set(deployment.getName() + ".tar.gz");
                tar.getDestinationDirectory().set(project.getLayout().getBuildDirectory().dir("cpanel"));
                tar.with(deployment.getFiles());
                // the file that holds passwords never belongs on a website
                tar.exclude("**/.env");
                tar.setPreserveFileTimestamps(true);
                tar.setReproducibleFileOrder(true);
                readable(tar);
            });

            TaskProvider<CpanelDeploy> deploy = project.getTasks().register("deploy" + name + "ToCpanel", CpanelDeploy.class, task -> {
                task.setGroup(GROUP);
                task.setDescription("Publishes " + deployment.getName() + " on the cPanel hosting account.");
                task.getArchive().from(archive);
                task.getHost().set(cpanel.getHost());
                task.getUsername().set(cpanel.getUsername());
                task.getToken().set(cpanel.getToken());
                task.getTarget().set(deployment.getTarget());
            });
            all.configure(task -> task.dependsOn(deploy));
        });
    }

    /** A web server must be able to read the files, whatever rights they have on the machine that builds. */
    @SuppressWarnings("deprecation")
    private static void readable(Tar tar) {
        if (GradleVersion.current().getBaseVersion().compareTo(GradleVersion.version("8.3")) >= 0) {
            tar.filePermissions(p -> p.unix("0644"));
            tar.dirPermissions(p -> p.unix("0755"));
        } else {
            tar.setFileMode(0644);
            tar.setDirMode(0755);
        }
    }
}
