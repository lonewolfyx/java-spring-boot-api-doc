FROM eclipse-temurin:21-jre
ADD --checksum=sha256:7b5ddee69f9e0593088995db22043de234a3bc60739d772d5fb5bf8447670cab https://github.com/alibaba/Sentinel/releases/download/1.8.9/sentinel-dashboard-1.8.9.jar /dashboard.jar
ENTRYPOINT ["java","-Xms32m","-Xmx144m","-XX:ActiveProcessorCount=2","-XX:+UseSerialGC","-Dserver.port=8080","-jar","/dashboard.jar"]
